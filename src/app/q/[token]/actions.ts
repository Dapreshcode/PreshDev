"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { TERMS_VERSION } from "@/lib/terms-of-service/terms";
import { sendQuotationDecisionAlert } from "@/lib/norifications";

const validToken = (t: unknown): t is string =>
  typeof t === "string" && t.length >= 20 && t.length <= 100;

export async function markViewed(token: string) {
  if (!validToken(token)) return;
  await prisma.quotation.updateMany({
    where: { accessToken: token, status: "SENT" },
    data: { status: "VIEWED", viewedAt: new Date() },
  });
}

export async function acceptQuotation(token: string, input: { name: string; agreed: boolean }) {
  if (!validToken(token)) return { ok: false as const, error: "This link isn't valid." };

  const name = String(input?.name ?? "").trim();
  if (name.length < 2 || name.length > 120) {
    return { ok: false as const, error: "Please type your full name." };
  }
  if (input?.agreed !== true) {
    return { ok: false as const, error: "Please confirm that you agree to the Terms of Service." };
  }

  const q = await prisma.quotation.findUnique({
    where: { accessToken: token },
    select: { id: true, status: true, validUntil: true, projectRequestId: true },
  });
  if (!q || !["SENT", "VIEWED"].includes(q.status)) {
    return { ok: false as const, error: "This quotation can no longer be accepted." };
  }

  if (q.validUntil && q.validUntil.getTime() < Date.now()) {
    await prisma.quotation.update({ where: { id: q.id }, data: { status: "EXPIRED" } });
    revalidatePath(`/q/${token}`);
    return { ok: false as const, error: "This quotation has expired. Please contact us for an updated one." };
  }

  const accepted = await prisma.$transaction(async (tx) => {
    // The status filter makes a double click or two tabs safe: only one can win
    const result = await tx.quotation.updateMany({
      where: { id: q.id, status: { in: ["SENT", "VIEWED"] } },
      data: { status: "ACCEPTED", acceptedAt: new Date(), acceptedName: name, termsVersion: TERMS_VERSION },
    });
    if (result.count !== 1) return false;
    await tx.projectRequest.update({ where: { id: q.projectRequestId }, data: { status: "ACCEPTED" } });
    return true;
  });

  if (!accepted) return { ok: false as const, error: "This quotation can no longer be accepted." };

  after(() => sendQuotationDecisionAlert(q.id, "accepted"));
  revalidatePath(`/q/${token}`);
  revalidatePath(`/admin/requests/${q.projectRequestId}`);
  revalidatePath("/admin/requests");
  return { ok: true as const };
}

export async function declineQuotation(token: string, reason: string) {
  if (!validToken(token)) return { ok: false as const, error: "This link isn't valid." };

  const cleanReason = String(reason ?? "").trim().slice(0, 500);

  const q = await prisma.quotation.findUnique({
    where: { accessToken: token },
    select: { id: true, status: true, projectRequestId: true },
  });
  if (!q || !["SENT", "VIEWED"].includes(q.status)) {
    return { ok: false as const, error: "This quotation can no longer be declined." };
  }

  const declined = await prisma.$transaction(async (tx) => {
    const result = await tx.quotation.updateMany({
      where: { id: q.id, status: { in: ["SENT", "VIEWED"] } },
      data: { status: "REJECTED", declinedAt: new Date(), declineReason: cleanReason || null },
    });
    if (result.count !== 1) return false;
    // Back to you for a decision: revise the quotation, or close the request
    await tx.projectRequest.update({ where: { id: q.projectRequestId }, data: { status: "UNDER_REVIEW" } });
    return true;
  });

  if (!declined) return { ok: false as const, error: "This quotation can no longer be declined." };

  after(() => sendQuotationDecisionAlert(q.id, "declined"));
  revalidatePath(`/q/${token}`);
  revalidatePath(`/admin/requests/${q.projectRequestId}`);
  revalidatePath("/admin/requests");
  return { ok: true as const };
}