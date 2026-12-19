"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/admin-auth";
import { calculateTotals, splitPlan } from "@/lib/quotation/quotation-calc";
import { randomBytes } from "crypto";
import { sendQuotationEmail } from "@/lib/norifications";

const newToken = () => randomBytes(24).toString("base64url");

const itemSchema = z.object({
  itemType: z.enum(["BASE", "FEATURE", "CUSTOM", "SERVICE"]),
  title: z.string().trim().min(1, "Every item needs a title.").max(200),
  description: z.string().trim().max(1000).optional().default(""),
  quantity: z.number().int().min(1).max(1000),
  unitPrice: z.number().min(0).max(1_000_000_000),
  recurringLabel: z.string().trim().max(40).optional().default(""),
  featureId: z.string().max(100).nullable().optional(),
});

const payloadSchema = z.object({
  items: z.array(itemSchema).min(1, "Add at least one item.").max(40),
  discount: z.number().min(0).max(1_000_000_000),
  taxPercent: z.number().min(0).max(100),
  planType: z.enum(["FULL", "TWO_INSTALLMENTS", "THREE_INSTALLMENTS"]),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid-until date."),
  estimatedDuration: z.number().int().min(1).max(730).nullable(),
  notes: z.string().trim().max(3000).optional().default(""),
});

const money = (kobo: number) => (kobo / 100).toFixed(2);

async function nextQuotationNumber(tx: Prisma.TransactionClient) {
  const prefix = `PD-Q-${new Date().getFullYear()}-`;
  const last = await tx.quotation.findFirst({
    where: { quotationNumber: { startsWith: prefix } },
    orderBy: { quotationNumber: "desc" },
    select: { quotationNumber: true },
  });
  const next = last ? parseInt(last.quotationNumber.slice(prefix.length), 10) + 1 : 1;
  return `${prefix}${String(next).padStart(4, "0")}`;
}

export async function saveQuotation(requestId: string, input: unknown) {
  await requireAdmin();

  const parsed = payloadSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const p = parsed.data;

  const validUntil = new Date(`${p.validUntil}T23:59:59+01:00`); // end of day, Lagos time
  if (Number.isNaN(validUntil.getTime()) || validUntil.getTime() < Date.now()) {
    return { ok: false as const, error: "The valid-until date must be in the future." };
  }

  const totals = calculateTotals(p.items, p.discount, p.taxPercent);
  if (toKoboCheck(p.discount) > totals.subtotal) {
    return { ok: false as const, error: "The discount can't be more than the subtotal." };
  }
  if (totals.total <= 0) {
    return { ok: false as const, error: "The total must be more than zero." };
  }

  const request = await prisma.projectRequest.findUnique({
    where: { id: requestId },
    select: { id: true, status: true, quotation: { select: { id: true, status: true } } },
  });
  if (!request) return { ok: false as const, error: "Request not found." };
  if (["REJECTED", "CONVERTED"].includes(request.status)) {
    return { ok: false as const, error: "This request is closed. Reopen it before quoting." };
  }
  if (request.quotation && request.quotation.status !== "DRAFT") {
    return { ok: false as const, error: "This quotation has been sent and can no longer be edited." };
  }

  const splits = splitPlan(totals.total, p.planType);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const fields = {
        subtotal: money(totals.subtotal),
        discount: totals.discount > 0 ? money(totals.discount) : null,
        tax: totals.tax > 0 ? money(totals.tax) : null,
        taxPercentage: p.taxPercent > 0 ? p.taxPercent.toFixed(2) : null,
        total: money(totals.total),
        depositRequired: money(splits[0].amount),
        estimatedDuration: p.estimatedDuration,
        notes: p.notes || null,
        validUntil,
        baseCurrency: "NGN" as const,
        baseAmount: money(totals.total),
        displayCurrency: "NGN" as const,
        displayAmount: money(totals.total),
      };

      let quotationId = request.quotation?.id;
      let quotationNumber: string;

      if (quotationId) {
        const updated = await tx.quotation.update({
          where: { id: quotationId },
          data: fields,
          select: { quotationNumber: true },
        });
        quotationNumber = updated.quotationNumber;
        await tx.quotationItem.deleteMany({ where: { quotationId } });
        await tx.paymentPlan.deleteMany({ where: { quotationId } }); // installments cascade
      } else {
        quotationNumber = await nextQuotationNumber(tx);
        const created = await tx.quotation.create({
          data: { ...fields, quotationNumber, projectRequestId: requestId },
          select: { id: true },
        });
        quotationId = created.id;
      }

      await tx.quotationItem.createMany({
        data: p.items.map((item, index) => ({
          quotationId: quotationId!,
          itemType: item.itemType,
          title: item.title,
          description: item.description || null,
          quantity: item.quantity,
          unitPrice: item.unitPrice.toFixed(2),
          total: money(item.quantity * Math.round(item.unitPrice * 100)),
          recurringLabel: item.recurringLabel || null,
          featureId: item.featureId ?? null,
          sortOrder: index,
        })),
      });

      await tx.paymentPlan.create({
        data: {
          quotationId,
          type: p.planType,
          installments: {
            create: splits.map((s) => ({
              installmentNumber: s.installmentNumber,
              percentage: s.percentage.toFixed(2),
              amount: money(s.amount),
            })),
          },
        },
      });

      if (["SUBMITTED", "UNDER_REVIEW"].includes(request.status)) {
        await tx.projectRequest.update({
          where: { id: requestId },
          data: { status: "QUOTE_PENDING" },
        });
      }

      return quotationNumber;
    });

    revalidatePath(`/admin/requests/${requestId}`);
    revalidatePath(`/admin/requests/${requestId}/quotation`);
    revalidatePath("/admin/requests");
    return { ok: true as const, quotationNumber: result };
  } catch (error) {
    console.error("[quotation] save failed:", error);
    return { ok: false as const, error: "Could not save the quotation. Please try again." };
  }
}

function toKoboCheck(n: number) {
  return Math.round(n * 100);
}


{/** Sends a quotation to the client */}
export async function sendQuotation(requestId: string) {
  await requireAdmin();

  const q = await prisma.quotation.findUnique({
    where: { projectRequestId: requestId },
    select: {
      id: true,
      status: true,
      total: true,
      validUntil: true,
      _count: { select: { items: true } },
    },
  });

  if (!q) return { ok: false as const, error: "Save the quotation first." };
  if (q.status !== "DRAFT") return { ok: false as const, error: "This quotation has already been sent." };
  if (q._count.items === 0 || Number(q.total.toString()) <= 0) {
    return { ok: false as const, error: "The quotation needs items and a total above zero." };
  }
  if (!q.validUntil || q.validUntil.getTime() < Date.now()) {
    return { ok: false as const, error: "Set a valid-until date in the future." };
  }

  // A fresh, strong token at send time: draft links never work
  const token = newToken();

  await prisma.$transaction([
    prisma.quotation.update({
      where: { id: q.id },
      data: { status: "SENT", sentAt: new Date(), viewedAt: null, accessToken: token },
    }),
    prisma.projectRequest.update({ where: { id: requestId }, data: { status: "QUOTED" } }),
  ]);

  const link = `${process.env.BETTER_AUTH_URL ?? ""}/q/${token}`;
  const emailed = await sendQuotationEmail(q.id, link);

  revalidatePath(`/admin/requests/${requestId}`);
  revalidatePath(`/admin/requests/${requestId}/quotation`);
  revalidatePath("/admin/requests");
  revalidatePath("/admin");
  return { ok: true as const, emailed, link };
}

export async function reopenQuotation(requestId: string) {
  await requireAdmin();

  const q = await prisma.quotation.findUnique({
    where: { projectRequestId: requestId },
    select: { id: true, status: true },
  });
  if (!q) return { ok: false as const, error: "No quotation found." };
  if (!["SENT", "VIEWED", "REJECTED", "EXPIRED"].includes(q.status)) {
    return { ok: false as const, error: "Only sent, declined or expired quotations can be reopened." };
  }

  await prisma.$transaction([
    prisma.quotation.update({
      where: { id: q.id },
      data: {
        status: "DRAFT",
        accessToken: newToken(), // the old link stops working
        sentAt: null,
        viewedAt: null,
        declinedAt: null,
        declineReason: null,
      },
    }),
    prisma.projectRequest.update({ where: { id: requestId }, data: { status: "QUOTE_PENDING" } }),
  ]);

  revalidatePath(`/admin/requests/${requestId}`);
  revalidatePath(`/admin/requests/${requestId}/quotation`);
  revalidatePath("/admin/requests");
  return { ok: true as const };
}