"use server";

import { z } from "zod";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import type { Currency } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { splitPlan, type PlanType } from "@/lib/quotation/quotation-calc";
import { nextReference, remainingKobo, toKobo } from "@/lib/payment/payment-utils";
import { sendPaymentSubmittedAlert } from "@/lib/norifications";

const validToken = (t: unknown): t is string =>
  typeof t === "string" && t.length >= 20 && t.length <= 100;

const money = (kobo: number) => (kobo / 100).toFixed(2);
const fail = (error: string) => ({ ok: false as const, error });

async function loadPayable(token: string) {
  const q = await prisma.quotation.findUnique({
    where: { accessToken: token },
    select: {
      id: true,
      status: true,
      quotationNumber: true,
      displayCurrency: true,
      paymentPlan: {
        select: {
          installments: {
            orderBy: { installmentNumber: "asc" },
            select: {
              id: true,
              installmentNumber: true,
              amount: true,
              status: true,
              payments: {
                orderBy: { createdAt: "asc" },
                select: { id: true, status: true, amount: true },
              },
            },
          },
        },
      },
    },
  });
  if (!q || q.status !== "ACCEPTED" || !q.paymentPlan) return null;
  const next = q.paymentPlan.installments.find((i) => i.status !== "PAID") ?? null;
  return { q, next };
}

async function resolveAccount(accountId: string | null | undefined, currency: Currency) {
  if (!accountId) return { ok: true as const, id: null as string | null };
  const account = await prisma.paymentAccount.findFirst({
    where: { id: accountId, isActive: true, currency },
    select: { id: true },
  });
  return account ? { ok: true as const, id: account.id as string | null } : { ok: false as const, id: null };
}

export async function choosePaymentPlan(token: string, planType: string) {
  if (!validToken(token)) return fail("This link isn't valid.");
  if (!["FULL", "TWO_INSTALLMENTS", "THREE_INSTALLMENTS"].includes(planType)) {
    return fail("Choose a payment option.");
  }

  const q = await prisma.quotation.findUnique({
    where: { accessToken: token },
    select: { id: true, status: true, total: true, paymentPlan: { select: { id: true } } },
  });
  if (!q || q.status !== "ACCEPTED") return fail("This quotation isn't open for payment.");
  if (q.paymentPlan) return fail("A payment plan has already been chosen.");

  const splits = splitPlan(toKobo(q.total), planType as PlanType);

  try {
    await prisma.$transaction(async (tx) => {
      await tx.paymentPlan.create({
        data: {
          quotationId: q.id,
          type: planType as PlanType,
          installments: {
            create: splits.map((s) => ({
              installmentNumber: s.installmentNumber,
              percentage: s.percentage.toFixed(2),
              amount: money(s.amount),
            })),
          },
        },
      });
      await tx.quotation.update({
        where: { id: q.id },
        data: { depositRequired: money(splits[0].amount) },
      });
    });
  } catch {
    return fail("A payment plan has already been chosen.");
  }

  revalidatePath(`/pay/${token}`);
  return { ok: true as const };
}

// The client changed their mind. Only allowed while no payment has been started.
export async function resetPaymentPlan(token: string) {
  if (!validToken(token)) return fail("This link isn't valid.");

  const q = await prisma.quotation.findUnique({
    where: { accessToken: token },
    select: {
      id: true,
      status: true,
      paymentPlan: {
        select: { id: true, installments: { select: { _count: { select: { payments: true } } } } },
      },
    },
  });
  if (!q || q.status !== "ACCEPTED" || !q.paymentPlan) return fail("There's no plan to change.");

  if (q.paymentPlan.installments.some((i) => i._count.payments > 0)) {
    return fail("A payment has already been started, so the plan can't be changed here. Please contact us and we'll help.");
  }

  await prisma.$transaction([
    prisma.paymentPlan.delete({ where: { id: q.paymentPlan.id } }), // installments cascade
    prisma.quotation.update({ where: { id: q.id }, data: { depositRequired: null } }),
  ]);

  revalidatePath(`/pay/${token}`);
  return { ok: true as const };
}

// The client pressed "Continue on WhatsApp": record the intent (status PENDING)
export async function startWhatsAppPayment(token: string, installmentId: string, accountId?: string | null) {
  if (!validToken(token)) return fail("This link isn't valid.");

  const loaded = await loadPayable(token);
  if (!loaded) return fail("This quotation isn't open for payment.");
  const { q, next } = loaded;
  if (!next || next.id !== installmentId) return fail("That installment isn't payable right now.");

  // Already started or already submitted: nothing more to record
  if (next.payments.some((p) => p.status === "PENDING" || p.status === "AWAITING_VERIFICATION")) {
    return { ok: true as const };
  }

  const remaining = remainingKobo(next);
  if (remaining <= 0) return fail("This installment is already paid.");

  const account = await resolveAccount(typeof accountId === "string" ? accountId : null, q.displayCurrency);
  if (!account.ok) return fail("That payment account isn't available.");

  const attempt = next.payments.length + 1;
  if (attempt > 6) return fail("Too many attempts. Please contact us.");

  try {
    await prisma.payment.create({
      data: {
        paymentInstallmentId: next.id,
        amount: money(remaining),
        currency: q.displayCurrency,
        paymentMethod: "BANK_TRANSFER",
        status: "PENDING",
        proofChannel: "WHATSAPP",
        notes: "Started from the payment page. Waiting for the receipt on WhatsApp.",
        paymentReference: nextReference(q.quotationNumber, next.installmentNumber, attempt),
        paymentAccountId: account.id,
      },
    });
  } catch (error) {
    console.error("[payment] whatsapp start failed:", error);
    return fail("We couldn't record that. Please try again.");
  }

  revalidatePath(`/pay/${token}`);
  return { ok: true as const };
}

const proofSchema = z.object({
  storageKey: z.string().regex(/^payment-proofs\/[0-9a-f-]{36}\/[A-Za-z0-9_.\-]+$/),
  fileUrl: z.string().startsWith("https://").includes(".private.blob.vercel-storage.com/"),
  fileName: z.string().max(200),
  fileType: z.string().max(100).nullable().optional(),
  fileSize: z.number().int().positive().max(10 * 1024 * 1024).nullable().optional(),
});

const submitSchema = z.object({
  installmentId: z.string().min(1).max(100),
  accountId: z.string().max(100).nullable().optional(),
  payerName: z.string().trim().min(2, "Please enter the name on the payment.").max(120),
  note: z.string().trim().max(500).optional().default(""),
  files: z.array(proofSchema).min(1, "Attach your proof of payment.").max(5),
});

export async function submitPayment(token: string, input: unknown) {
  if (!validToken(token)) return fail("This link isn't valid.");

  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const p = parsed.data;

  const loaded = await loadPayable(token);
  if (!loaded) return fail("This quotation isn't open for payment.");
  const { q, next } = loaded;
  if (!next || next.id !== p.installmentId) return fail("That installment isn't payable right now.");
  if (next.payments.some((x) => x.status === "AWAITING_VERIFICATION")) {
    return fail("A payment is already waiting to be verified.");
  }

  const remaining = remainingKobo(next);
  if (remaining <= 0) return fail("This installment is already paid.");

  const account = await resolveAccount(p.accountId, q.displayCurrency);
  if (!account.ok) return fail("That payment account isn't available.");

  const proofs = p.files.map((f) => ({
    fileName: f.fileName,
    fileUrl: f.fileUrl,
    storageKey: f.storageKey,
    fileType: f.fileType ?? null,
    fileSize: f.fileSize ?? null,
  }));

  try {
    // If they started on WhatsApp first, upgrade that same record instead of making a second one
    const pending = next.payments.find((x) => x.status === "PENDING");
    let paymentId: string;

    if (pending) {
      await prisma.payment.update({
        where: { id: pending.id },
        data: {
          amount: money(remaining),
          status: "AWAITING_VERIFICATION",
          proofChannel: "UPLOAD",
          payerName: p.payerName,
          notes: p.note || null,
          paymentAccountId: account.id,
          proofs: { create: proofs },
        },
      });
      paymentId = pending.id;
    } else {
      const attempt = next.payments.length + 1;
      if (attempt > 6) return fail("Too many attempts. Please contact us.");

      const created = await prisma.payment.create({
        data: {
          paymentInstallmentId: next.id,
          amount: money(remaining),
          currency: q.displayCurrency,
          paymentMethod: "BANK_TRANSFER",
          status: "AWAITING_VERIFICATION",
          proofChannel: "UPLOAD",
          payerName: p.payerName,
          notes: p.note || null,
          paymentReference: nextReference(q.quotationNumber, next.installmentNumber, attempt),
          paymentAccountId: account.id,
          proofs: { create: proofs },
        },
        select: { id: true },
      });
      paymentId = created.id;
    }

    after(() => sendPaymentSubmittedAlert(paymentId));
  } catch (error) {
    console.error("[payment] submit failed:", error);
    return fail("We couldn't record your payment. Please try again.");
  }

  revalidatePath(`/pay/${token}`);
  return { ok: true as const };
}