"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/admin-auth";
import { COUNTRIES } from "@/data/countries";

const fail = (error: string) => ({ ok: false as const, error });
const validCodes = new Set(COUNTRIES.map((c) => c.code.toUpperCase()));

const businessSchema = z.object({
  companyName: z.string().trim().min(1, "Enter your company name.").max(100),
  companyEmail: z.string().trim().email("Enter a valid email address.").max(200),
  companyPhone: z
    .string()
    .trim()
    .regex(/^(\+?[0-9][0-9 ()\-]{6,28})?$/, "Enter the phone number in international form, like +234 801 234 5678."),
  companyAddress: z.string().trim().max(300),
  websiteUrl: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "The website must start with http:// or https://"),
  quotationValidityDays: z.number().int().min(1, "Validity must be at least 1 day.").max(180),
  taxEnabled: z.boolean(),
  taxPercentage: z.number().min(0).max(100),
});

export async function saveBusinessSettings(input: unknown) {
  await requireAdmin();

  const parsed = businessSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const p = parsed.data;

  if (p.taxEnabled && p.taxPercentage <= 0) {
    return fail("Enter a tax percentage above zero, or turn tax off.");
  }

  const data = {
    companyName: p.companyName,
    companyEmail: p.companyEmail,
    companyPhone: p.companyPhone || null,
    companyAddress: p.companyAddress || null,
    websiteUrl: p.websiteUrl || null,
    quotationValidityDays: p.quotationValidityDays,
    taxEnabled: p.taxEnabled,
    taxPercentage: p.taxEnabled ? p.taxPercentage.toFixed(2) : null,
  };

  try {
    const existing = await prisma.businessSettings.findFirst({ select: { id: true } });
    if (existing) {
      await prisma.businessSettings.update({ where: { id: existing.id }, data });
    } else {
      // defaultDepositPercentage is required by the schema; the payment plans don't use it
      await prisma.businessSettings.create({ data: { ...data, defaultDepositPercentage: "50.00" } });
    }
  } catch (error) {
    console.error("[settings] save failed:", error);
    return fail("Could not save the settings. Please try again.");
  }

  revalidatePath("/admin/settings");
  return { ok: true as const };
}

const accountSchema = z.object({
  id: z.string().max(100).nullable(),
  label: z.string().trim().min(1, "Give the account a label.").max(60),
  currency: z.enum(["NGN", "USD", "EUR", "GBP", "CAD", "AUD"]),
  bankName: z.string().trim().min(1, "Enter the bank name.").max(100),
  accountName: z.string().trim().min(1, "Enter the account name.").max(100),
  accountNumber: z.string().trim().min(3, "Enter the account number.").max(50),
  instructions: z.string().trim().max(500),
  extraDetails: z.string().trim().max(1000),
  countries: z.string().trim().max(300),
  sortOrder: z.number().int().min(0).max(999),
  isActive: z.boolean(),
});

export async function saveAccount(input: unknown) {
  await requireAdmin();

  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const p = parsed.data;

  const codes = [...new Set(p.countries.split(/[\s,;]+/).filter(Boolean).map((c) => c.toUpperCase()))];
  const unknown = codes.find((c) => !validCodes.has(c));
  if (unknown) return fail(`"${unknown}" isn't a valid country code. Use two-letter codes like GB, DE or NG.`);

  const lines = p.extraDetails.split("\n").filter((l) => l.trim());
  if (lines.length > 10) return fail("Use at most 10 extra detail lines.");

  const data = {
    label: p.label,
    currency: p.currency,
    bankName: p.bankName,
    accountName: p.accountName,
    accountNumber: p.accountNumber,
    instructions: p.instructions || null,
    extraDetails: p.extraDetails || null,
    countries: codes,
    sortOrder: p.sortOrder,
    isActive: p.isActive,
  };

  try {
    if (p.id) {
      await prisma.paymentAccount.update({ where: { id: p.id }, data });
    } else {
      await prisma.paymentAccount.create({ data });
    }
  } catch (error) {
    console.error("[settings] account save failed:", error);
    return fail("Could not save the account. Please try again.");
  }

  revalidatePath("/admin/settings");
  return { ok: true as const };
}

export async function setAccountActive(id: string, isActive: boolean) {
  await requireAdmin();
  try {
    await prisma.paymentAccount.update({ where: { id }, data: { isActive } });
  } catch {
    return fail("Account not found.");
  }
  revalidatePath("/admin/settings");
  return { ok: true as const };
}

export async function deleteAccount(id: string) {
  await requireAdmin();

  const account = await prisma.paymentAccount.findUnique({
    where: { id },
    select: { _count: { select: { payments: true } } },
  });
  if (!account) return fail("Account not found.");
  if (account._count.payments > 0) {
    return fail("Payments are linked to this account, so it can't be deleted. Switch it off instead.");
  }

  await prisma.paymentAccount.delete({ where: { id } });
  revalidatePath("/admin/settings");
  return { ok: true as const };
}