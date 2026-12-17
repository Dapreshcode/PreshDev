"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin-auth";
import { prisma } from "@/lib/prisma";

const MANUAL_STATUSES = ["SUBMITTED", "UNDER_REVIEW", "QUOTE_PENDING", "REJECTED"] as const;
const LOCKED_STATUSES = ["QUOTED", "ACCEPTED", "CONVERTED"];

export async function updateRequestStatus(requestId: string, status: string) {
  await requireAdmin();

  if (!(MANUAL_STATUSES as readonly string[]).includes(status)) {
    return { ok: false, error: "Invalid status." };
  }

  const existing = await prisma.projectRequest.findUnique({
    where: { id: requestId },
    select: { status: true },
  });
  if (!existing) return { ok: false, error: "Request not found." };

  if (LOCKED_STATUSES.includes(existing.status)) {
    return {
      ok: false,
      error: "This request already has a quotation, so its status changes through the quotation.",
    };
  }

  await prisma.projectRequest.update({
    where: { id: requestId },
    data: { status: status as (typeof MANUAL_STATUSES)[number] },
  });

  revalidatePath(`/admin/requests/${requestId}`);
  revalidatePath("/admin/requests");
  revalidatePath("/admin");
  return { ok: true };
}