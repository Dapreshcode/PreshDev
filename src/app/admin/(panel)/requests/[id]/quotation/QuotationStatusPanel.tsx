"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reopenQuotation } from "./action";

const LABELS: Record<string, string> = {
  SENT: "Sent, waiting for the client",
  VIEWED: "Viewed by the client",
  ACCEPTED: "Accepted",
  REJECTED: "Declined by the client",
  EXPIRED: "Expired",
};

export default function QuotationStatusPanel({
  requestId,
  status,
  link,
  note,
}: {
  requestId: string;
  status: string;
  link: string | null;
  note: string | null;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const canReopen = ["SENT", "VIEWED", "REJECTED", "EXPIRED"].includes(status);

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-surface p-6">
      <p className="text-sm font-semibold text-text-primary">{LABELS[status] ?? status}</p>
      {note && <p className="text-sm text-text-muted">{note}</p>}

      {link && (
        <div className="flex flex-wrap items-center gap-2">
          <input readOnly value={link} className="min-w-[240px] flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs text-text-primary" />
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } catch {
                setMessage("Couldn't copy automatically. Select the link and copy it.");
              }
            }}
            className="rounded-lg border border-border px-3 py-2 text-sm text-text-primary transition hover:border-accent hover:text-accent"
          >
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      )}

      {canReopen && (
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            const warning =
              status === "SENT" || status === "VIEWED"
                ? "Reopen as a draft? The link already sent to the client will stop working."
                : "Reopen this quotation as a draft?";
            if (!window.confirm(warning)) return;
            startTransition(async () => {
              const result = await reopenQuotation(requestId);
              if (result.ok) router.refresh();
              else setMessage(result.error);
            });
          }}
          className="rounded-lg border border-border px-4 py-2 text-sm text-text-primary transition hover:border-amber-400 hover:text-amber-400 disabled:opacity-50"
        >
          {pending ? "Working..." : "Reopen as draft"}
        </button>
      )}

      {message && <p className="text-sm text-red-400">{message}</p>}
    </section>
  );
}