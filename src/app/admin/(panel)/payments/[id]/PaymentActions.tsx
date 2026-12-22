"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmPayment, dismissPendingPayment, rejectPayment } from "../actions";

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-text-primary outline-none focus:border-accent";

export default function PaymentActions({
  paymentId,
  status,
  claimedAmount,
  currency,
  remainingText,
  defaultMethod,
}: {
  paymentId: string;
  status: string;
  claimedAmount: string;
  currency: string;
  remainingText: string;
  defaultMethod: string;
}) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [amount, setAmount] = useState(claimedAmount);
  const [method, setMethod] = useState(defaultMethod);
  const [receivedOn, setReceivedOn] = useState(today);
  const [bankReference, setBankReference] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = () => {
    if (!window.confirm(`Only confirm if ${currency} ${amount} has actually arrived in your account. Continue?`)) return;
    setMessage(null);
    startTransition(async () => {
      const result = await confirmPayment(paymentId, {
        amount: Number(amount.replace(/[,\s]/g, "")),
        method,
        receivedOn,
        bankReference,
      });
      if (result.ok) {
        setMessage({
          ok: true,
          text: `Confirmed. Receipt ${result.receiptNumber}${result.projectCreated ? " and the project has been created." : "."}`,
        });
        router.refresh();
      } else {
        setMessage({ ok: false, text: result.error });
      }
    });
  };

  const reject = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await rejectPayment(paymentId, reason);
      if (result.ok) {
        router.refresh();
      } else {
        setMessage({ ok: false, text: result.error });
      }
    });
  };

  const dismiss = () => {
    if (!window.confirm("Remove this unconfirmed WhatsApp payment? The client can then start again.")) return;
    startTransition(async () => {
      const result = await dismissPendingPayment(paymentId);
      if (result.ok) router.push("/admin/payments");
      else setMessage({ ok: false, text: result.error });
    });
  };

  return (
    <section className="space-y-5 rounded-2xl border border-border bg-surface p-6">
      <h2 className="text-lg font-semibold text-text-primary">Confirm payment</h2>
      <p className="text-sm text-text-muted">
        Check your bank account first. Still due on this installment: {remainingText}.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-text-muted">Amount received ({currency})</label>
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">Method</label>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputClass}>
            <option value="BANK_TRANSFER">Bank transfer</option>
            <option value="INTERNATIONAL_TRANSFER">International transfer</option>
            <option value="CASH">Cash</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">Date received</label>
          <input type="date" value={receivedOn} onChange={(e) => setReceivedOn(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">Bank reference (optional)</label>
          <input value={bankReference} onChange={(e) => setBankReference(e.target.value)} className={inputClass} />
        </div>
      </div>

      <button
        type="button"
        disabled={pending}
        onClick={confirm}
        className="rounded-xl bg-accent px-6 py-3 font-semibold text-background transition hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Working..." : "Confirm payment received"}
      </button>

      {status === "AWAITING_VERIFICATION" ? (
        <div className="space-y-3 border-t border-border pt-5">
          <h3 className="text-sm font-semibold text-text-primary">Can't verify it?</h3>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="Reason shown to the client (e.g. no matching credit in our account)"
            className={inputClass}
          />
          <button
            type="button"
            disabled={pending}
            onClick={reject}
            className="rounded-xl border border-border px-5 py-2 text-sm text-text-primary transition hover:border-red-400 hover:text-red-400 disabled:opacity-50"
          >
            Reject and email the client
          </button>
        </div>
      ) : (
        <div className="border-t border-border pt-5">
          <button
            type="button"
            disabled={pending}
            onClick={dismiss}
            className="text-sm text-text-muted hover:text-red-400 disabled:opacity-50"
          >
            Dismiss this WhatsApp payment (it never came through)
          </button>
        </div>
      )}

      {message && <p className={`text-sm ${message.ok ? "text-green-400" : "text-red-400"}`}>{message.text}</p>}
    </section>
  );
}