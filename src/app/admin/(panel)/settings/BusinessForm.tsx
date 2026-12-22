"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveBusinessSettings } from "./actions";

type Values = {
  companyName: string;
  companyEmail: string;
  companyPhone: string;
  companyAddress: string;
  websiteUrl: string;
  quotationValidityDays: string;
  taxEnabled: boolean;
  taxPercentage: string;
};

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-text-primary outline-none focus:border-accent";

export default function BusinessForm({ initial }: { initial: Values }) {
  const router = useRouter();
  const [v, setV] = useState<Values>(initial);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof Values>(key: K, value: Values[K]) => setV((prev) => ({ ...prev, [key]: value }));

  const save = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await saveBusinessSettings({
        ...v,
        quotationValidityDays: Math.floor(Number(v.quotationValidityDays) || 0),
        taxPercentage: Number(v.taxPercentage) || 0,
      });
      if (result.ok) {
        setMessage({ ok: true, text: "Saved." });
        router.refresh();
      } else {
        setMessage({ ok: false, text: result.error });
      }
    });
  };

  return (
    <fieldset disabled={pending} className="space-y-4 rounded-2xl border border-border bg-surface p-6">
      <h2 className="text-lg font-semibold text-text-primary">Business details</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-text-muted">Company name</label>
          <input value={v.companyName} onChange={(e) => set("companyName", e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">Company email</label>
          <input type="email" value={v.companyEmail} onChange={(e) => set("companyEmail", e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">WhatsApp / phone (international form)</label>
          <input value={v.companyPhone} onChange={(e) => set("companyPhone", e.target.value)} placeholder="+234 801 234 5678" className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">Website</label>
          <input value={v.websiteUrl} onChange={(e) => set("websiteUrl", e.target.value)} placeholder="https://preshdev.com" className={inputClass} />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs text-text-muted">Address (optional)</label>
        <textarea value={v.companyAddress} onChange={(e) => set("companyAddress", e.target.value)} rows={2} className={inputClass} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-text-muted">New quotations are valid for (days)</label>
          <input value={v.quotationValidityDays} onChange={(e) => set("quotationValidityDays", e.target.value)} inputMode="numeric" className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">Tax</label>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-text-muted">
              <input type="checkbox" checked={v.taxEnabled} onChange={(e) => set("taxEnabled", e.target.checked)} />
              Add tax to quotations
            </label>
            {v.taxEnabled && (
              <input value={v.taxPercentage} onChange={(e) => set("taxPercentage", e.target.value)} inputMode="decimal" placeholder="%" className={`${inputClass} w-24`} />
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button type="button" onClick={save} className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-background transition hover:opacity-90 disabled:opacity-50">
          {pending ? "Saving..." : "Save details"}
        </button>
        {message && <span className={`text-sm ${message.ok ? "text-green-400" : "text-red-400"}`}>{message.text}</span>}
      </div>
    </fieldset>
  );
}