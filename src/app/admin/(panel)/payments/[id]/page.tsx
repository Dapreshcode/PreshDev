import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/admin-auth";
import { formatDateTime, formatFileSize, formatMoney } from "@/lib/admin/format";
import { remainingKobo } from "@/lib/payment/payment-utils";
import PaymentActions from "./PaymentActions";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-text-muted">{label}</p>
      <div className="mt-1 whitespace-pre-wrap text-sm text-text-primary">{children || "—"}</div>
    </div>
  );
}

export default async function PaymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;

  const p = await prisma.payment.findUnique({
    where: { id },
    include: {
      proofs: { orderBy: { createdAt: "asc" } },
      paymentAccount: { select: { label: true, bankName: true, accountNumber: true } },
      paymentInstallment: {
        select: {
          installmentNumber: true,
          amount: true,
          payments: { select: { status: true, amount: true } },
          paymentPlan: {
            select: {
              installments: { select: { id: true } },
              quotation: {
                select: {
                  quotationNumber: true,
                  total: true,
                  projectRequest: {
                    select: {
                      id: true,
                      projectName: true,
                      client: { select: { name: true, email: true, phone: true } },
                    },
                  },
                  project: { select: { projectCode: true } },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!p) notFound();

  const inst = p.paymentInstallment;
  const quotation = inst.paymentPlan.quotation;
  const client = quotation.projectRequest.client;
  const total = inst.paymentPlan.installments.length;
  const remaining = remainingKobo(inst);
  const open = p.status === "PENDING" || p.status === "AWAITING_VERIFICATION";

  return (
    <div className="space-y-6">
      <Link href="/admin/payments" className="text-sm text-text-muted hover:text-accent">
        ← All payments
      </Link>

      <div>
        <h1 className="text-2xl font-semibold text-text-primary">{formatMoney(p.amount, p.currency)}</h1>
        <p className="mt-1 text-sm text-text-muted">
          {p.paymentReference} · submitted {formatDateTime(p.createdAt)}
        </p>
      </div>

      <section className="grid gap-4 rounded-2xl border border-border bg-surface p-6 md:grid-cols-2">
        <Row label="Client">
          {client.name}
          <div className="text-xs text-text-muted">{client.email}{client.phone ? ` · ${client.phone}` : ""}</div>
        </Row>
        <Row label="Project">
          <Link href={`/admin/requests/${quotation.projectRequest.id}`} className="text-accent hover:underline">
            {quotation.projectRequest.projectName}
          </Link>
          <div className="text-xs text-text-muted">
            {quotation.quotationNumber}
            {quotation.project ? ` · ${quotation.project.projectCode}` : ""}
          </div>
        </Row>
        <Row label="Installment">{total === 1 ? "Full payment" : `${inst.installmentNumber} of ${total}`}</Row>
        <Row label="Still due on this installment">{formatMoney(remaining / 100, p.currency)}</Row>
        <Row label="Paid by">{p.payerName}</Row>
        <Row label="Sent via">{p.proofChannel === "WHATSAPP" ? "WhatsApp" : p.proofChannel === "UPLOAD" ? "Uploaded on the payment page" : ""}</Row>
        <Row label="Account chosen">
          {p.paymentAccount ? `${p.paymentAccount.label} (${p.paymentAccount.bankName}, ${p.paymentAccount.accountNumber})` : ""}
        </Row>
        <Row label="Client's note">{p.notes}</Row>
        {p.receiptNumber && <Row label="Receipt">{p.receiptNumber}</Row>}
        {p.status === "REJECTED" && <Row label="Rejection reason">{p.rejectionReason}</Row>}
      </section>

      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-3 text-lg font-semibold text-text-primary">Proof of payment</h2>
        {p.proofs.length === 0 ? (
          <p className="text-sm text-text-muted">
            {p.proofChannel === "WHATSAPP"
              ? "No file here. The receipt should be in your WhatsApp chat."
              : "No proof attached."}
          </p>
        ) : (
          <ul className="space-y-2">
            {p.proofs.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-4 rounded-xl border border-border p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm text-text-primary">{f.fileName}</p>
                  <p className="text-xs text-text-muted">{formatFileSize(f.fileSize)}</p>
                </div>
                <a href={`/api/admin/payment-proofs/${f.id}`} className="shrink-0 text-sm text-accent hover:underline">
                  Download
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {open && (
        <PaymentActions
          paymentId={p.id}
          status={p.status}
          claimedAmount={p.amount.toString()}
          currency={p.currency}
          remainingText={formatMoney(remaining / 100, p.currency)}
          defaultMethod={p.currency === "NGN" ? "BANK_TRANSFER" : "INTERNATIONAL_TRANSFER"}
        />
      )}

      {p.status === "SUCCESS" && (
        <p className="text-sm text-text-muted">
          Confirmed {p.verifiedAt ? formatDateTime(p.verifiedAt) : ""}. The receipt {p.receiptNumber} was emailed to the client.
        </p>
      )}
    </div>
  );
}