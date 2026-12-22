"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { COUNTRIES } from "@/data/countries";
import { deleteAccount, saveAccount, setAccountActive } from "./actions";

export type AccountView = {
  id: string;
  label: string;
  currency: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  instructions: string;
  extraDetails: string;
  countries: string[];
  sortOrder: number;
  isActive: boolean;
  paymentCount: number;
};

type FormValues = {
  label: string;
  currency: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  instructions: string;
  extraDetails: string;
  countries: string;
  sortOrder: string;
  isActive: boolean;
};

const CURRENCIES = ["NGN", "USD", "EUR", "GBP", "CAD", "AUD"];

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-text-primary outline-none focus:border-accent";

function AccountForm({ initial, onDone }: { initial: AccountView | null; onDone: () => void }) {
  const router = useRouter();
  const [v, setV] = useState<FormValues>({
    label: initial?.label ?? "",
    currency: initial?.currency ?? "NGN",
    bankName: initial?.bankName ?? "",
    accountName: initial?.accountName ?? "",
    accountNumber: initial?.accountNumber ?? "",
    instructions: initial?.instructions ?? "",
    extraDetails: initial?.extraDetails ?? "",
    countries: (initial?.countries ?? []).join(", "),
    sortOrder: String(initial?.sortOrder ?? 0),
    isActive: initial?.isActive ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => setV((prev) => ({ ...prev, [key]: value }));

  const codes = [...new Set(v.countries.split(/[\s,;]+/).filter(Boolean).map((c) => c.toUpperCase()))];
  const preview = codes.map((code) => ({
    code,
    name: COUNTRIES.find((c) => c.code.toUpperCase() === code)?.name ?? null,
  }));

  const save = () => {
    setError(null);
    startTransition(async () => {
      const result = await saveAccount({
        id: initial?.id ?? null,
        ...v,
        sortOrder: Math.floor(Number(v.sortOrder) || 0),
      });
      if (result.ok) {
        router.refresh();
        onDone();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <fieldset disabled={pending} className="space-y-4 rounded-xl border border-accent/30 bg-background p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-text-muted">Label (what clients see on the button)</label>
          <input value={v.label} onChange={(e) => set("label", e.target.value)} placeholder="e.g. GTBank (NGN)" className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">Currency</label>
          <select value={v.currency} onChange={(e) => set("currency", e.target.value)} className={inputClass}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">Bank name</label>
          <input value={v.bankName} onChange={(e) => set("bankName", e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">Account name</label>
          <input value={v.accountName} onChange={(e) => set("accountName", e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">Account number</label>
          <input value={v.accountNumber} onChange={(e) => set("accountNumber", e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-muted">Display order (lower shows first)</label>
          <input value={v.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} inputMode="numeric" className={inputClass} />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs text-text-muted">
          Extra details, one per line as Label: value (SWIFT, IBAN, routing number…)
        </label>
        <textarea
          value={v.extraDetails}
          onChange={(e) => set("extraDetails", e.target.value)}
          rows={3}
          placeholder={"SWIFT/BIC: ABCDEFGH\nIBAN: GB00 0000 0000 0000"}
          className={inputClass}
        />
        <p className="mt-1 text-xs text-text-muted">Each line gets its own copy button for the client.</p>
      </div>

      <div>
        <label className="mb-1 block text-xs text-text-muted">Countries this account is shown to</label>
        <input value={v.countries} onChange={(e) => set("countries", e.target.value)} placeholder="GB, IE, DE (leave empty for all clients)" className={inputClass} />
        {preview.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {preview.map((p) => (
              <span key={p.code} className={`rounded-full px-2.5 py-1 text-xs ${p.name ? "bg-accent/10 text-text-primary" : "bg-red-500/10 text-red-400"}`}>
                {p.name ? `${p.name} (${p.code})` : `${p.code}: not a country code`}
              </span>
            ))}
          </div>
        )}
        <p className="mt-1 text-xs text-text-muted">
          Clients from these countries see this account first. With the field empty, the account is a general one for
          its currency.
        </p>
      </div>

      <div>
        <label className="mb-1 block text-xs text-text-muted">Instructions for the client (optional)</label>
        <textarea value={v.instructions} onChange={(e) => set("instructions", e.target.value)} rows={2} className={inputClass} />
      </div>

      <label className="flex items-center gap-2 text-sm text-text-muted">
        <input type="checkbox" checked={v.isActive} onChange={(e) => set("isActive", e.target.checked)} />
        Active (shown on payment pages)
      </label>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex gap-3">
        <button type="button" onClick={save} className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-background transition hover:opacity-90 disabled:opacity-50">
          {pending ? "Saving..." : initial ? "Save account" : "Add account"}
        </button>
        <button type="button" onClick={onDone} className="text-sm text-text-muted hover:text-text-primary">
          Cancel
        </button>
      </div>
    </fieldset>
  );
}

export default function AccountManager({ accounts }: { accounts: AccountView[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const toggle = (a: AccountView) =>
    startTransition(async () => {
      setMessage(null);
      const result = await setAccountActive(a.id, !a.isActive);
      if (result.ok) router.refresh();
      else setMessage(result.error);
    });

  const remove = (a: AccountView) => {
    if (!window.confirm(`Delete "${a.label}"? This can't be undone.`)) return;
    startTransition(async () => {
      setMessage(null);
      const result = await deleteAccount(a.id);
      if (result.ok) router.refresh();
      else setMessage(result.error);
    });
  };

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-surface p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-text-primary">Payment accounts</h2>
        {editing !== "new" && (
          <button type="button" onClick={() => setEditing("new")} className="rounded-xl border border-border px-4 py-2 text-sm text-text-primary transition hover:border-accent hover:text-accent">
            + Add account
          </button>
        )}
      </div>

      {editing === "new" && <AccountForm initial={null} onDone={() => setEditing(null)} />}

      {accounts.length === 0 && editing !== "new" && (
        <p className="text-sm text-text-muted">No accounts yet.</p>
      )}

      <ul className="space-y-3">
        {accounts.map((a) =>
          editing === a.id ? (
            <li key={a.id}>
              <AccountForm initial={a} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li key={a.id} className={`rounded-xl border p-4 ${a.isActive ? "border-border" : "border-border/50 opacity-70"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-text-primary">
                    {a.label} <span className="text-xs text-text-muted">· {a.currency}</span>
                    {!a.isActive && <span className="ml-2 rounded-full bg-border/40 px-2 py-0.5 text-xs text-text-muted">Off</span>}
                  </p>
                  <p className="mt-1 text-sm text-text-muted">
                    {a.bankName} · {a.accountName} · {a.accountNumber}
                  </p>
                  <p className="mt-1 text-xs text-text-muted">
                    {a.countries.length > 0 ? `Shown to: ${a.countries.join(", ")}` : "General account (all clients in this currency)"}
                    {a.paymentCount > 0 ? ` · ${a.paymentCount} payment${a.paymentCount > 1 ? "s" : ""}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 gap-3 text-sm">
                  <button type="button" onClick={() => setEditing(a.id)} className="text-accent hover:underline">Edit</button>
                  <button type="button" disabled={pending} onClick={() => toggle(a)} className="text-text-muted hover:text-text-primary disabled:opacity-50">
                    {a.isActive ? "Switch off" : "Switch on"}
                  </button>
                  <button type="button" disabled={pending} onClick={() => remove(a)} className="text-text-muted hover:text-red-400 disabled:opacity-50">
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ),
        )}
      </ul>

      {message && <p className="text-sm text-red-400">{message}</p>}
    </section>
  );
}