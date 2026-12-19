"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin-auth";
import { prisma } from "@/lib/prisma";

export async function savePrice(
  kind: "WEBSITE_TYPE" | "FEATURE",
  targetId: string,
  raw: string,
) {
  await requireAdmin();

  if (kind !== "WEBSITE_TYPE" && kind !== "FEATURE") {
    return { ok: false, error: "Invalid price type." };
  }

  const cleaned = raw.replace(/[,\s₦]/g, "");
  let amount: number | null = null;

  if (cleaned !== "") {
    amount = Number(cleaned);
    if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000) {
      return { ok: false, error: "Enter a valid amount." };
    }
    amount = Math.round(amount * 100) / 100;
  }

  const target =
    kind === "WEBSITE_TYPE"
      ? await prisma.websiteType.findUnique({ where: { id: targetId }, select: { name: true } })
      : await prisma.feature.findUnique({ where: { id: targetId }, select: { name: true } });

  if (!target) return { ok: false, error: "Item not found." };

  const where =
    kind === "WEBSITE_TYPE"
      ? { pricingType: "WEBSITE_TYPE" as const, websiteTypeId: targetId }
      : { pricingType: "FEATURE" as const, featureId: targetId };

  await prisma.$transaction(async (tx) => {
    const existing = await tx.pricingConfiguration.findMany({
      where,
      select: { id: true },
    });

    // Blank = remove the price
    if (amount === null) {
      if (existing.length > 0) await tx.pricingConfiguration.deleteMany({ where });
      return;
    }

    if (existing.length > 0) {
      await tx.pricingConfiguration.update({
        where: { id: existing[0].id },
        data: { amount, isActive: true },
      });
      // Tidy any accidental duplicates
      if (existing.length > 1) {
        await tx.pricingConfiguration.deleteMany({
          where: { id: { in: existing.slice(1).map((e) => e.id) } },
        });
      }
    } else {
      await tx.pricingConfiguration.create({
        data: {
          ...where,
          name: kind === "WEBSITE_TYPE" ? `${target.name} base package` : `${target.name} add-on`,
          amount,
        },
      });
    }
  });

  revalidatePath("/admin/pricing");
  return { ok: true };
}