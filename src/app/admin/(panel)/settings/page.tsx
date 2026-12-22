import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/admin-auth";
import BusinessForm from "./BusinessForm";
import AccountManager from "./AccountManager";

export default async function SettingsPage() {
  await requireAdmin();

  const [settings, accounts] = await Promise.all([
    prisma.businessSettings.findFirst(),
    prisma.paymentAccount.findMany({
      orderBy: [{ currency: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
      include: { _count: { select: { payments: true } } },
    }),
  ]);

  const hasActiveNgn = accounts.some((a) => a.isActive && a.currency === "NGN");

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold text-text-primary">Settings</h1>

      {!hasActiveNgn && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-400">
          You have no active NGN account, so clients paying in naira won't see any bank details yet.
        </p>
      )}
      {!settings?.companyPhone && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-400">
          No phone number is set, so the WhatsApp option is hidden on the payment page.
        </p>
      )}

      <BusinessForm
        initial={{
          companyName: settings?.companyName ?? "Presh Dev",
          companyEmail: settings?.companyEmail ?? "",
          companyPhone: settings?.companyPhone ?? "",
          companyAddress: settings?.companyAddress ?? "",
          websiteUrl: settings?.websiteUrl ?? "",
          quotationValidityDays: String(settings?.quotationValidityDays ?? 14),
          taxEnabled: settings?.taxEnabled ?? false,
          taxPercentage: settings?.taxPercentage ? settings.taxPercentage.toString() : "",
        }}
      />

      <AccountManager
        accounts={accounts.map((a) => ({
          id: a.id,
          label: a.label,
          currency: a.currency,
          bankName: a.bankName,
          accountName: a.accountName,
          accountNumber: a.accountNumber,
          instructions: a.instructions ?? "",
          extraDetails: a.extraDetails ?? "",
          countries: a.countries,
          sortOrder: a.sortOrder,
          isActive: a.isActive,
          paymentCount: a._count.payments,
        }))}
      />
    </div>
  );
}