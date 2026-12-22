import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatMoney, whatsappLink } from "@/lib/admin/format";
import { PLAN_TEXT, nextReference, remainingKobo } from "@/lib/payment/payment-utils";
import PlanChooser from "./PlanChooser";
import PaymentForm from "./PaymentForm";
import ChangePlanButton from "./ChangePlanButton";

export const metadata: Metadata = {
  title: "Payment | Presh Dev",
  robots: { index: false, follow: false },
};

const STATUS_TEXT: Record<string, string> = {
  PENDING: "Not paid",
  PARTIALLY_PAID: "Partly paid",
  PAID: "Paid",
  OVERDUE: "Overdue",
};

export default async function PaymentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (token.length < 20 || token.length > 100) notFound();

  const q = await prisma.quotation.findUnique({
    where: { accessToken: token },
    select: {
      id: true,
      status: true,
      quotationNumber: true,
      total: true,
      displayCurrency: true,
      projectRequest: {
        select: { projectName: true, client: { select: { name: true, country: true } } },
      },
      paymentPlan: {
        select: {
          type: true,
          installments: {
            orderBy: { installmentNumber: "asc" },
            select: {
              id: true,
              installmentNumber: true,
              amount: true,
              status: true,
              payments: {
                orderBy: { createdAt: "asc" },
                select: { status: true, amount: true, paymentReference: true, rejectionReason: true, proofChannel: true },
              },
            },
          },
        },
      },
    },
  });

  if (!q || q.status === "DRAFT") notFound();
  if (q.status !== "ACCEPTED") redirect(`/q/${token}`);

  const [settings, accounts] = await Promise.all([
    prisma.businessSettings.findFirst({ select: { companyName: true, companyEmail: true, companyPhone: true } }),
    prisma.paymentAccount.findMany({
      where: { isActive: true, currency: q.displayCurrency },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        label: true,
        bankName: true,
        accountName: true,
        accountNumber: true,
        instructions: true,
        extraDetails: true,
        countries: true,
      },
    }),
  ]);

  // Pick the accounts for this client's country: targeted ones first, then general ones
  const country = (q.projectRequest.client.country ?? "").trim().toUpperCase();
  const targeted = country ? accounts.filter((a) => a.countries.some((c) => c.toUpperCase() === country)) : [];
  const general = accounts.filter((a) => a.countries.length === 0);
  const shownAccounts = targeted.length > 0 ? targeted : general.length > 0 ? general : accounts;

  const m = (v: { toString(): string }) => formatMoney(v, q.displayCurrency);
  const plan = q.paymentPlan;
  const companyName = settings?.companyName ?? "Presh Dev";

  const header = (
    <header>
      <p className="text-sm text-text-muted">Quotation {q.quotationNumber}</p>
      <h1 className="mt-1 text-3xl font-semibold text-text-primary">{q.projectRequest.projectName}</h1>
      <p className="mt-2 text-sm text-text-muted">Total: {m(q.total)}</p>
    </header>
  );

  const helpLink = whatsappLink(
    settings?.companyPhone,
    `Hello ${companyName}, I have a question about quotation ${q.quotationNumber}.`,
  );

  const help = (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="text-sm font-semibold text-text-primary">Need help?</h2>
      <div className="mt-3 flex flex-wrap gap-3 text-sm">
        {helpLink && (
          <a href={helpLink} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-accent px-4 py-2 font-semibold text-background">
            WhatsApp us
          </a>
        )}
        {settings?.companyEmail && (
          <a href={`mailto:${settings.companyEmail}`} className="rounded-xl border border-border px-4 py-2 text-text-primary hover:border-accent hover:text-accent">
            Email us
          </a>
        )}
      </div>
    </section>
  );

  // Step 1: choose a plan
  if (!plan) {
    return (
      <main className="mx-auto max-w-2xl space-y-6 px-4 pb-16 pt-28">
        {header}
        <PlanChooser token={token} totalKobo={Math.round(Number(q.total.toString()) * 100)} currency={q.displayCurrency} />
        {help}
      </main>
    );
  }

  const installments = plan.installments;
  const next = installments.find((i) => i.status !== "PAID");
  const canChangePlan = installments.every((i) => i.payments.length === 0);

  let body: React.ReactNode;

  if (!next) {
    body = (
      <div className="rounded-xl border border-green-500/30 bg-green-500/10 p-6 text-sm text-green-400">
        All payments have been received. Thank you!
      </div>
    );
  } else {
    const remaining = remainingKobo(next);
    const waiting = next.payments.find((p) => p.status === "AWAITING_VERIFICATION");
    const pendingWhatsApp = next.payments.find((p) => p.status === "PENDING" && p.proofChannel === "WHATSAPP");
    const lastRejected = [...next.payments].reverse().find((p) => p.status === "REJECTED");
    const reference = nextReference(q.quotationNumber, next.installmentNumber, next.payments.length + 1);
    const label = installments.length === 1 ? "Full payment" : `Payment ${next.installmentNumber} of ${installments.length}`;

    if (waiting) {
      body = (
        <div className="space-y-3 rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-text-primary">Payment received for checking</h2>
          <p className="text-sm text-text-muted">
            Thank you. We're verifying your payment of {m(waiting.amount)} (reference {waiting.paymentReference}). We'll
            email you once it's confirmed.
          </p>
        </div>
      );
    } else {
      body = (
        <>
          {lastRejected && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
              We couldn't verify your last payment{lastRejected.rejectionReason ? `: ${lastRejected.rejectionReason}` : "."} Please
              check the details and try again.
            </div>
          )}
          {pendingWhatsApp && (
            <div className="rounded-xl border border-border bg-surface p-4 text-sm text-text-muted">
              You started a WhatsApp payment ({pendingWhatsApp.paymentReference}). Send your receipt in the chat and we'll
              confirm it. You can also upload your proof below instead.
            </div>
          )}
          <PaymentForm
            token={token}
            installmentId={next.id}
            label={label}
            planLabel={PLAN_TEXT[plan.type]}
            amountText={formatMoney(remaining / 100, q.displayCurrency)}
            reference={pendingWhatsApp?.paymentReference ?? reference}
            accounts={shownAccounts.map((a) => ({
              id: a.id,
              label: a.label,
              bankName: a.bankName,
              accountName: a.accountName,
              accountNumber: a.accountNumber,
              instructions: a.instructions,
              extraDetails: a.extraDetails,
            }))}
            whatsappPhone={settings?.companyPhone ?? null}
            email={settings?.companyEmail ?? null}
            companyName={companyName}
            projectName={q.projectRequest.projectName}
            quotationNumber={q.quotationNumber}
            clientName={q.projectRequest.client.name}
          />
        </>
      );
    }
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 pb-16 pt-28">
      {header}

      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-1 text-lg font-semibold text-text-primary">Your payment plan</h2>
        <p className="mb-3 text-sm text-text-muted">{PLAN_TEXT[plan.type]}</p>
        <ul className="space-y-2 text-sm">
          {installments.map((i) => (
            <li key={i.id} className="flex justify-between gap-3">
              <span className="text-text-muted">
                {installments.length === 1 ? "Full payment" : `Payment ${i.installmentNumber}`} · {STATUS_TEXT[i.status] ?? i.status}
              </span>
              <span className="text-text-primary">{m(i.amount)}</span>
            </li>
          ))}
        </ul>
        {canChangePlan && <ChangePlanButton token={token} />}
      </section>

      {body}
      {help}
    </main>
  );
}