"use client";

import { useState, useTransition } from "react";
import { savePrice } from "./actions";

export default function PriceInput({
  kind,
  targetId,
  initial,
}: {
  kind: "WEBSITE_TYPE" | "FEATURE";
  targetId: string;
  initial: string;
}) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const dirty = value.trim() !== saved.trim();

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-text-muted">₦</span>
      <input
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setMessage(null);
        }}
        inputMode="decimal"
        placeholder="not set"
        className="w-32 rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-text-primary outline-none focus:border-accent"
      />
      <button
        type="button"
        disabled={!dirty || pending}
        onClick={() =>
          startTransition(async () => {
            const result = await savePrice(kind, targetId, value);
            if (result.ok) {
              setSaved(value);
              setMessage("Saved");
            } else {
              setMessage(result.error ?? "Failed");
            }
          })
        }
        className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-background transition hover:opacity-90 disabled:opacity-40"
      >
        {pending ? "..." : "Save"}
      </button>
      {message && <span className="text-xs text-text-muted">{message}</span>}
    </div>
  );
}