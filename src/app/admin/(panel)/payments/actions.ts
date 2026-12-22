"use server";

import { z } from "zod";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/admin-auth";
import { formatMoney } from "@/lib/admin/format";
import { remainingKobo, toKobo } from "@/lib/payment/payment-utils";
import { nextProjectCode, nextReceiptNumber } from "@/lib/receipt-number-generated/numbering";
import { sendPaymentConfirmedEmail, sendPaymentRejectedEmail } from "@/lib/norifications";

const fail = (error: string) => ({ ok: false as const, error });
const money = (kobo: number) => (kobo / 100).toFixed(2);

const confirmSchema = z.object({
  amount: z.number().positive("Enter the amount you received.").max(1_000_000_000),
  method: z.enum(["BANK_TRANSFER", "INTERNATIONAL_TRANSFER", "CASH", "OTHER"]),
  receivedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  bankReference: z.string().trim().max(120).optional().default(""),
});

export async function confirmPayment(paymentId: string, input: unknown) {
  const admin = await requireAdmin();

  const parsed = confirmSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const p = parsed.data;
  const amountKobo = Math.round(p.amount * 100);

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      status: true,
      currency: true,
      paymentInstallment: {
        select: {
          id: true,
          installmentNumber: true,
          amount: true,
          payments: { select: { status: true, amount: true } },
          paymentPlan: {
            select: {
              quotation: {
                select: {
                  id: true,
                  quotationNumber: true,
                  estimatedDuration: true,
                  projectRequestId: true,
                  projectRequest: { select: { projectName: true, description: true } },
                  project: { select: { id: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!payment) return fail("Payment not found.");
  if (!["PENDING", "AWAITING_VERIFICATION"].includes(payment.status)) {
    return fail("This payment has already been handled.");
  }

  const inst = payment.paymentInstallment;
  const quotation = inst.paymentPlan.quotation;
  const remaining = remainingKobo(inst); // what was still due before this payment

  if (amountKobo > remaining) {
    return fail(`The amount can't be more than what's still due (${formatMoney(remaining / 100, payment.currency)}).`);
  }

  const paidAfter = toKobo(inst.amount) - remaining + amountKobo;
  const fullyPaid = paidAfter >= toKobo(inst.amount);
  const paidAt = p.receivedOn ? new Date(`${p.receivedOn}T12:00:00+01:00`) : new Date();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const receiptNumber = await nextReceiptNumber(tx);

      // The status filter means a double click can only confirm once
      const updated = await tx.payment.updateMany({
        where: { id: payment.id, status: { in: ["PENDING", "AWAITING_VERIFICATION"] } },
        data: {
          status: "SUCCESS",
          amount: money(amountKobo),
          paymentMethod: p.method,
          paidAt,
          verifiedAt: new Date(),
          verifiedById: admin.id,
          receiptNumber,
          transactionReference: p.bankReference || null,
          rejectionReason: null,
        },
      });
      if (updated.count !== 1) return null;

      await tx.paymentInstallment.update({
        where: { id: inst.id },
        data: { status: fullyPaid ? "PAID" : "PARTIALLY_PAID" },
      });

      let projectId = quotation.project?.id ?? null;
      let projectCreated = false;

      // The first installment paid in full starts the project
      if (!projectId && inst.installmentNumber === 1 && fullyPaid) {
        const project = await tx.project.create({
          data: {
            projectCode: await nextProjectCode(tx),
            projectRequestId: quotation.projectRequestId,
            quotationId: quotation.id,
            name: quotation.projectRequest.projectName,
            description: quotation.projectRequest.description,
            estimatedCompletionDate: quotation.estimatedDuration
              ? new Date(Date.now() + quotation.estimatedDuration * 86_400_000)
              : null,
          },
          select: { id: true },
        });
        projectId = project.id;
        projectCreated = true;

        await tx.projectRequest.update({
          where: { id: quotation.projectRequestId },
          data: { status: "CONVERTED" },
        });
        await tx.activity.createMany({
          data: [
            { projectId, userId: admin.id, type: "QUOTATION_APPROVED", title: `Quotation ${quotation.quotationNumber} accepted` },
            { projectId, userId: admin.id, type: "PROJECT_CREATED", title: "Project created" },
          ],
        });
      }

      if (projectId) {
        await tx.activity.create({
          data: {
            projectId,
            userId: admin.id,
            type: "PAYMENT_RECEIVED",
            title: `Payment received: ${formatMoney(amountKobo / 100, payment.currency)} (${receiptNumber})`,
          },
        });
      }

      return { receiptNumber, projectCreated };
    });

    if (!result) return fail("This payment has already been handled.");

    after(() => sendPaymentConfirmedEmail(payment.id, { projectCreated: result.projectCreated }));

    revalidatePath("/admin/payments");
    revalidatePath(`/admin/payments/${payment.id}`);
    revalidatePath(`/admin/requests/${quotation.projectRequestId}`);
    revalidatePath("/admin/requests");
    revalidatePath("/admin");
    return { ok: true as const, receiptNumber: result.receiptNumber, projectCreated: result.projectCreated };
  } catch (error) {
    console.error("[payment] confirm failed:", error);
    return fail("Could not confirm the payment. Please try again.");
  }
}

export async function rejectPayment(paymentId: string, reason: string) {
  const admin = await requireAdmin();

  const clean = String(reason ?? "").trim();
  if (clean.length < 3 || clean.length > 300) return fail("Give a short reason (3 to 300 characters).");

  const updated = await prisma.payment.updateMany({
    where: { id: paymentId, status: "AWAITING_VERIFICATION" },
    data: { status: "REJECTED", rejectionReason: clean, verifiedById: admin.id },
  });
  if (updated.count !== 1) return fail("This payment can't be rejected. It may already be handled.");

  after(() => sendPaymentRejectedEmail(paymentId));

  revalidatePath("/admin/payments");
  revalidatePath(`/admin/payments/${paymentId}`);
  revalidatePath("/admin");
  return { ok: true as const };
}

// A WhatsApp payment that never came through: remove it so the client can start fresh
export async function dismissPendingPayment(paymentId: string) {
  await requireAdmin();

  const result = await prisma.payment.deleteMany({ where: { id: paymentId, status: "PENDING" } });
  if (result.count !== 1) return fail("Only unconfirmed WhatsApp payments can be dismissed.");

  revalidatePath("/admin/payments");
  revalidatePath("/admin");
  return { ok: true as const };
}