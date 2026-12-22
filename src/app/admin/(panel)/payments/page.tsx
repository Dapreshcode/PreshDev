import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/admin-auth";
import { formatDateTime, formatMoney } from "@/lib/admin/format";

const TABS: { id: string; label: string; where: Prisma.PaymentWhereInput }[] = [
  { id: "open", label: "To verify", where: { status: { in: ["AWAITING_VERIFICATION", "PENDING"] } } },
  { id: "confirmed", label: "Confirmed", where: { status: "SUCCESS" } },
  { id: "rejected", label: "Rejected", where: { status: "REJECTED" } },
];

const STATUS_LABEL: Record<string, { text: string; style: string }> = {
  AWAITING_VERIFICATION: { text: "To verify", style: "bg-amber-500/10 text-amber-400" },
  PENDING: { text: "WhatsApp, waiting for receipt", style: "bg-blue-500/10 text-blue-400" },
  SUCCESS: { text: "Confirmed", style: "bg-green-500/10 text-green-400" },
  REJECTED: { text: "Rejected", style: "bg-red-500/10 text-red-400" },
};

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.id === sp.tab) ?? TABS[0];

  const payments = await prisma.payment.findMany({
    where: tab.where,
    orderBy: { createdAt: tab.id === "open" ? "asc" : "desc" }, // oldest waiting first
    take: 100,
    select: {
      id: true,
      status: true,
      amount: true,
      currency: true,
      paymentReference: true,
      receiptNumber: true,
      proofChannel: true,
      createdAt: true,
      paymentInstallment: {
        select: {
          installmentNumber: true,
          paymentPlan: {
            select: {
              installments: { select: { id: true } },
              quotation: {
                select: {
                  quotationNumber: true,
                  projectRequest: { select: { projectName: true, client: { select: { name: true } } } },
                },
              },
            },
          },
        },
      },
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-text-primary">Payments</h1>

      <div className="flex gap-2">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/admin/payments?tab=${t.id}`}
            className={`rounded-xl border px-4 py-2 text-sm ${t.id === tab.id ? "border-accent bg-accent/10 text-accent" : "border-border text-text-muted hover:text-text-primary"}`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wide text-text-muted">
            <tr>
              <th className="px-4 py-3">Client / project</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Submitted</th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-text-muted">
                  Nothing here.
                </td>
              </tr>
            )}
            {payments.map((p) => {
              const quotation = p.paymentInstallment.paymentPlan.quotation;
              const total = p.paymentInstallment.paymentPlan.installments.length;
              const status = STATUS_LABEL[p.status] ?? { text: p.status, style: "bg-border/40 text-text-muted" };
              return (
                <tr key={p.id} className="border-b border-border/60 last:border-0 hover:bg-accent/5">
                  <td className="px-4 py-3">
                    <Link href={`/admin/payments/${p.id}`} className="font-medium text-text-primary hover:text-accent">
                      {quotation.projectRequest.client.name}
                    </Link>
                    <div className="text-xs text-text-muted">{quotation.projectRequest.projectName}</div>
                  </td>
                  <td className="px-4 py-3 text-text-muted">
                    {total === 1 ? "Full payment" : `${p.paymentInstallment.installmentNumber} of ${total}`}
                    <div className="text-xs">{p.receiptNumber ?? p.paymentReference}</div>
                  </td>
                  <td className="px-4 py-3 text-text-primary">{formatMoney(p.amount, p.currency)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${status.style}`}>{status.text}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-text-muted">{formatDateTime(p.createdAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}