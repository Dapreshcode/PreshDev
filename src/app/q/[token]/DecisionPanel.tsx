"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { acceptQuotation, declineQuotation } from "./actions";

const inputClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent";

export default function DecisionPanel({ token }: { token: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const accept = () => {
    setError(null);
    startTransition(async () => {
      const result = await acceptQuotation(token, { name, agreed });
      if (result.ok) router.push(`/pay/${token}`);
      else setError(result.error);
    });
  };

  const decline = () => {
    setError(null);
    startTransition(async () => {
      const result = await declineQuotation(token, reason);
      if (result.ok) router.refresh();
      else setError(result.error);
    });
  };

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      {!declining ? (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-text-primary">Accept this quotation</h2>

          <div>
            <label htmlFor="fullName" className="mb-2 block text-sm font-medium text-text-secondary">
              Type your full name to accept
            </label>
            <input id="fullName" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={inputClass} />
          </div>

          <label className="flex items-start gap-3 text-sm text-text-muted">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1" />
            <span>
              I have read and agree to the{" "}
              <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                Terms of Service
              </a>
              .
            </span>
          </label>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={accept}
              disabled={pending}
              className="rounded-xl bg-accent px-6 py-3 font-semibold text-background transition hover:opacity-90 disabled:opacity-50"
            >
              {pending ? "Please wait..." : "Accept quotation"}
            </button>
            <button
              type="button"
              onClick={() => {
                setDeclining(true);
                setError(null);
              }}
              className="text-sm text-text-muted hover:text-text-primary"
            >
              Decline
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-text-primary">Decline this quotation</h2>
          <p className="text-sm text-text-muted">
            You can tell us why (optional), and we may be able to adjust the quotation.
          </p>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} className={inputClass} />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={decline}
              disabled={pending}
              className="rounded-xl border border-border px-6 py-3 font-semibold text-text-primary transition hover:border-red-400 hover:text-red-400 disabled:opacity-50"
            >
              {pending ? "Please wait..." : "Confirm decline"}
            </button>
            <button type="button" onClick={() => setDeclining(false)} className="text-sm text-text-muted hover:text-text-primary">
              Go back
            </button>
          </div>
        </div>
      )}
    </section>
  );
}