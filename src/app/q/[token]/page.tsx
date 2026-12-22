import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate, formatMoney } from "@/lib/admin/format";
import ViewTracker from "./ViewTracker";
import DecisionPanel from "./DecisionPanel";
import { splitPlan, PLAN_SPLITS, type PlanType } from "@/lib/quotation/quotation-calc";

export const metadata: Metadata = {
  title: "Your quotation | Presh Dev",
  robots: { index: false, follow: false },
};

export default async function PublicQuotationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (token.length < 20 || token.length > 100) notFound();

  const q = await prisma.quotation.findUnique({
    where: { accessToken: token },
    include: {
      items: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
      projectRequest: { select: { projectName: true, client: { select: { name: true } } } },
    },
  });
  if (!q || q.status === "DRAFT") notFound();

  const m = (v: { toString(): string }) => formatMoney(v, q.displayCurrency);
  const open = q.status === "SENT" || q.status === "VIEWED";
  const expired =
    q.status === "EXPIRED" || (open && q.validUntil !== null && q.validUntil.getTime() < Date.now());
  const actionable = open && !expired;

  const hasDiscount = q.discount && Number(q.discount.toString()) > 0;
  const hasTax = q.tax && Number(q.tax.toString()) > 0;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 pb-16 pt-28">
      <ViewTracker token={token} enabled={q.status === "SENT"} />

      <header>
        <p className="text-sm text-text-muted">Quotation {q.quotationNumber}</p>
        <h1 className="mt-1 text-3xl font-semibold text-text-primary">{q.projectRequest.projectName}</h1>
        <p className="mt-2 text-sm text-text-muted">
          Prepared for {q.projectRequest.client.name}
          {q.sentAt ? ` · ${formatDate(q.sentAt)}` : ""}
          {q.validUntil ? ` · Valid until ${formatDate(q.validUntil)}` : ""}
        </p>
      </header>

      {q.status === "ACCEPTED" && (
        <div className="rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-400">
          Accepted by {q.acceptedName}
          {q.acceptedAt ? ` on ${formatDate(q.acceptedAt)}` : ""}. We will share payment instructions with you shortly.
        </div>
      )}
      {q.status === "REJECTED" && (
        <div className="rounded-xl border border-border bg-surface p-4 text-sm text-text-muted">
          You declined this quotation. If you would like an updated one, reply to the email we sent you.
        </div>
      )}
      {expired && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-400">
          This quotation has expired. Please contact us for an updated one.
        </div>
      )}

      <section className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wide text-text-muted">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3 text-right">Qty</th>
              <th className="px-4 py-3 text-right">Price</th>
              <th className="px-4 py-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {q.items.map((item) => (
              <tr key={item.id} className="border-b border-border/60 align-top last:border-0">
                <td className="px-4 py-3">
                  <p className="font-medium text-text-primary">{item.title}</p>
                  {item.description && (
                    <p className="mt-1 whitespace-pre-wrap text-xs text-text-muted">{item.description}</p>
                  )}
                </td>
                <td className="px-4 py-3 text-right text-text-muted">{item.quantity}</td>
                <td className="px-4 py-3 text-right text-text-muted">
                  {m(item.unitPrice)}
                  {item.recurringLabel ? <span className="block text-xs">{item.recurringLabel}</span> : null}
                </td>
                <td className="px-4 py-3 text-right text-text-primary">{m(item.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="space-y-2 border-t border-border p-4 text-sm">
          <div className="flex justify-between text-text-muted"><dt>Subtotal</dt><dd>{m(q.subtotal)}</dd></div>
          {hasDiscount && q.discount && (
            <div className="flex justify-between text-text-muted"><dt>Discount</dt><dd>− {m(q.discount)}</dd></div>
          )}
          {hasTax && q.tax && (
            <div className="flex justify-between text-text-muted"><dt>Tax</dt><dd>{m(q.tax)}</dd></div>
          )}
          <div className="flex justify-between border-t border-border pt-3 text-base font-semibold text-text-primary">
            <dt>Total</dt><dd>{m(q.total)}</dd>
          </div>
        </dl>
      </section>

<section className="rounded-2xl border border-border bg-surface p-6">
  <h2 className="mb-3 text-lg font-semibold text-text-primary">Payment options</h2>
  <ul className="space-y-3 text-sm">
    {(Object.keys(PLAN_SPLITS) as PlanType[]).map((plan) => {
      const schedule = splitPlan(Math.round(Number(q.total.toString()) * 100), plan);
      return (
        <li key={plan} className="flex flex-wrap justify-between gap-2">
          <span className="text-text-muted">
            {plan === "FULL"
              ? "Full payment"
              : `${PLAN_SPLITS[plan].length === 2 ? "Two" : "Three"} installments (${PLAN_SPLITS[plan].join("/")})`}
          </span>
          <span className="text-text-primary">
            {schedule.map((s) => formatMoney(s.amount / 100, q.displayCurrency)).join("  +  ")}
          </span>
        </li>
      );
    })}
  </ul>
  <p className="mt-3 text-xs text-text-muted">You choose how to pay after you accept.</p>
</section>

      {(q.estimatedDuration || q.notes) && (
        <section className="space-y-3 rounded-2xl border border-border bg-surface p-6">
          {q.estimatedDuration && (
            <p className="text-sm text-text-muted">
              <span className="font-medium text-text-primary">Estimated delivery:</span> {q.estimatedDuration} days
            </p>
          )}
          {q.notes && <p className="whitespace-pre-wrap text-sm leading-6 text-text-muted">{q.notes}</p>}
        </section>
      )}

      {actionable && <DecisionPanel token={token} />}

      <p className="text-center text-xs text-text-muted">
        Questions? Reply to the email we sent you. By accepting you agree to our{" "}
        <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
          Terms of Service
        </a>
        .
      </p>
    </main>
  );
}