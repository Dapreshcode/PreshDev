"use client";

import { useState, useTransition } from "react";
import { updateRequestStatus } from "./actions";

const OPTIONS = [
  { value: "SUBMITTED", label: "New" },
  { value: "UNDER_REVIEW", label: "Under review" },
  { value: "QUOTE_PENDING", label: "Quote pending" },
  { value: "REJECTED", label: "Rejected" },
];

export default function StatusForm({
  requestId,
  current,
  locked,
}: {
  requestId: string;
  current: string;
  locked: boolean;
}) {
  const [status, setStatus] = useState(current);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (locked) {
    return <p className="text-sm text-text-muted">Status is managed through the quotation.</p>;
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-text-primary outline-none focus:border-accent"
      >
        {status === "DRAFT" && <option value="DRAFT" disabled>Draft (before launch)</option>}
        {OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <button
        type="button"
        disabled={pending || status === current || status === "DRAFT"}
        onClick={() =>
          startTransition(async () => {
            const result = await updateRequestStatus(requestId, status);
            setMessage(result.ok ? "Status updated." : result.error ?? "Failed.");
          })
        }
        className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-background transition hover:opacity-90 disabled:opacity-40"
      >
        {pending ? "Saving..." : "Update status"}
      </button>

      {message && <span className="text-sm text-text-muted">{message}</span>}
    </div>
  );
}