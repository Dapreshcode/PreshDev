"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveQuotation, sendQuotation } from "./action";
import { PLAN_SPLITS, calculateTotals, splitPlan, type PlanType } from "@/lib/quotation/quotation-calc";
import { formatMoney } from "@/lib/admin/format";

type ItemType = "BASE" | "FEATURE" | "CUSTOM" | "SERVICE";

type EditorItem = {
  key: string;
  itemType: ItemType;
  title: string;
  description: string;
  quantity: string;
  unitPrice: string;
  recurringLabel: string;
  featureId: string | null;
};

export type EditorInitial = {
  items: Omit<EditorItem, "key">[];
  discount: string;
  taxPercent: string;
  planType: PlanType;
  validUntil: string;
  estimatedDuration: string;
  notes: string;
};

const TYPE_LABELS: Record<ItemType, string> = {
  BASE: "Base package",
  FEATURE: "Feature",
  CUSTOM: "Custom work",
  SERVICE: "Service / extra",
};

const num = (s: string) => {
  const n = Number(s.replace(/[,\s₦]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-text-primary outline-none focus:border-accent";

export default function QuotationEditor({
  requestId,
  initial,
  locked,
}: {
  requestId: string;
  initial: EditorInitial;
  locked: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState<EditorItem[]>(() =>
    initial.items.map((i) => ({ ...i, key: crypto.randomUUID() })),
  );
  const [discount, setDiscount] = useState(initial.discount);
  const [taxPercent, setTaxPercent] = useState(initial.taxPercent);
  const [planType, setPlanType] = useState<PlanType>(initial.planType);
  const [validUntil, setValidUntil] = useState(initial.validUntil);
  const [duration, setDuration] = useState(initial.estimatedDuration);
  const [notes, setNotes] = useState(initial.notes);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const totals = calculateTotals(
    items.map((i) => ({ quantity: Math.max(1, Math.floor(num(i.quantity)) || 1), unitPrice: num(i.unitPrice) })),
    num(discount),
    num(taxPercent),
  );
  const money = (kobo: number) => formatMoney(kobo / 100, "NGN");

  const update = (key: string, patch: Partial<EditorItem>) =>
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  const remove = (key: string) => setItems((prev) => prev.filter((i) => i.key !== key));

  const add = (itemType: ItemType) =>
    setItems((prev) => [
      ...prev,
      {
        key: crypto.randomUUID(),
        itemType,
        title: "",
        description: "",
        quantity: "1",
        unitPrice: "",
        recurringLabel: "",
        featureId: null,
      },
    ]);

const buildPayload = () => ({
  items: items.map((i) => ({
    itemType: i.itemType,
    title: i.title,
    description: i.description,
    quantity: Math.floor(num(i.quantity)),
    unitPrice: num(i.unitPrice),
    recurringLabel: i.recurringLabel,
    featureId: i.featureId,
  })),
  discount: num(discount),
  taxPercent: num(taxPercent),
  planType,
  validUntil,
  estimatedDuration: duration.trim() ? Math.floor(num(duration)) : null,
  notes,
});

{/** Submits the quotation as a draft (can still be edited) */}
const submit = () => {
  setMessage(null);
  startTransition(async () => {
    const result = await saveQuotation(requestId, buildPayload());
    if (result.ok) {
      setMessage({ ok: true, text: `Saved as ${result.quotationNumber} (draft).` });
      router.refresh();
    } else {
      setMessage({ ok: false, text: result.error });
    }
  });
};

const saveAndSend = () => {
  if (!window.confirm("Send this quotation to the client now? You can't edit it unless you reopen it as a draft.")) return;
  setMessage(null);
  startTransition(async () => {
    const saved = await saveQuotation(requestId, buildPayload());
    if (!saved.ok) {
      setMessage({ ok: false, text: saved.error });
      return;
    }
    const sent = await sendQuotation(requestId);
    if (!sent.ok) {
      setMessage({ ok: false, text: sent.error });
    } else {
      setMessage({
        ok: true,
        text: sent.emailed
          ? "Sent. The client has been emailed."
          : "Marked as sent, but the email failed. Copy the link from the panel above and send it yourself.",
      });
    }
    router.refresh();
  });
};

  return (
    <fieldset disabled={locked || pending} className="space-y-6">
      {/* Items */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-text-primary">Items</h2>

        <div className="space-y-4">
          {items.map((item) => {
            const noPrice = item.unitPrice.trim() === "" || num(item.unitPrice) === 0;
            const lineKobo =
              Math.max(1, Math.floor(num(item.quantity)) || 1) * Math.round(num(item.unitPrice) * 100);

            return (
              <div key={item.key} className="space-y-3 rounded-xl border border-border p-4">
                <div className="grid gap-3 md:grid-cols-[160px_1fr]">
                  <select
                    value={item.itemType}
                    onChange={(e) => update(item.key, { itemType: e.target.value as ItemType })}
                    className={inputClass}
                  >
                    {(Object.keys(TYPE_LABELS) as ItemType[]).map((t) => (
                      <option key={t} value={t}>{TYPE_LABELS[t]}</option>
                    ))}
                  </select>
                  <input
                    value={item.title}
                    onChange={(e) => update(item.key, { title: e.target.value })}
                    placeholder="Item title (e.g. Domain registration)"
                    className={inputClass}
                  />
                </div>

                <textarea
                  value={item.description}
                  onChange={(e) => update(item.key, { description: e.target.value })}
                  rows={2}
                  placeholder="Description shown to the client (optional)"
                  className={inputClass}
                />

                <div className="grid gap-3 sm:grid-cols-5">
                  <div>
                    <label className="mb-1 block text-xs text-text-muted">Qty</label>
                    <input value={item.quantity} onChange={(e) => update(item.key, { quantity: e.target.value })} inputMode="numeric" className={inputClass} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-text-muted">Unit price (₦)</label>
                    <input
                      value={item.unitPrice}
                      onChange={(e) => update(item.key, { unitPrice: e.target.value })}
                      inputMode="decimal"
                      className={`${inputClass} ${noPrice ? "border-amber-500/60" : ""}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-text-muted">Recurring label</label>
                    <input value={item.recurringLabel} onChange={(e) => update(item.key, { recurringLabel: e.target.value })} placeholder="e.g. per year" className={inputClass} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-text-muted">Line total</label>
                    <p className="py-2 text-sm font-medium text-text-primary">{money(lineKobo)}</p>
                  </div>
                  <div className="flex items-end justify-end">
                    <button type="button" onClick={() => remove(item.key)} className="rounded-lg border border-border px-3 py-2 text-sm text-text-muted transition hover:border-red-400 hover:text-red-400">
                      Remove
                    </button>
                  </div>
                </div>
                {noPrice && <p className="text-xs text-amber-400">No price yet. Set one, or leave it at 0 if this item is included.</p>}
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={() => add("SERVICE")} className="rounded-lg border border-border px-4 py-2 text-sm text-text-primary transition hover:border-accent hover:text-accent">
            + Service / extra (domain, hosting…)
          </button>
          <button type="button" onClick={() => add("CUSTOM")} className="rounded-lg border border-border px-4 py-2 text-sm text-text-primary transition hover:border-accent hover:text-accent">
            + Custom work
          </button>
        </div>
      </section>

      {/* Adjustments and totals */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-text-primary">Totals</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-text-muted">Discount (₦, fixed amount)</label>
            <input value={discount} onChange={(e) => setDiscount(e.target.value)} inputMode="decimal" className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-xs text-text-muted">Tax (%)</label>
            <input value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} inputMode="decimal" className={inputClass} />
          </div>
        </div>

        <dl className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between text-text-muted"><dt>Subtotal</dt><dd>{money(totals.subtotal)}</dd></div>
          {totals.discount > 0 && <div className="flex justify-between text-text-muted"><dt>Discount</dt><dd>− {money(totals.discount)}</dd></div>}
          {totals.tax > 0 && <div className="flex justify-between text-text-muted"><dt>Tax</dt><dd>{money(totals.tax)}</dd></div>}
          <div className="flex justify-between border-t border-border pt-3 text-base font-semibold text-text-primary"><dt>Total</dt><dd>{money(totals.total)}</dd></div>
        </dl>
      </section>

      {/* Payment plan */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-text-primary">Payment plan</h2>
        <div className="space-y-3">
          {(Object.keys(PLAN_SPLITS) as PlanType[]).map((plan) => {
            const schedule = splitPlan(totals.total, plan);
            const label =
              plan === "FULL"
                ? "Full payment"
                : `${PLAN_SPLITS[plan].length === 2 ? "Two" : "Three"} installments (${PLAN_SPLITS[plan].join("/")})`;
            return (
              <label key={plan} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${planType === plan ? "border-accent bg-accent/10" : "border-border"}`}>
                <input type="radio" name="plan" checked={planType === plan} onChange={() => setPlanType(plan)} className="mt-1" />
                <div>
                  <p className="text-sm font-medium text-text-primary">{label}</p>
                  <p className="text-xs text-text-muted">{schedule.map((s) => money(s.amount)).join("  +  ")}</p>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* Terms */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-text-primary">Validity and notes</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-text-muted">Valid until</label>
            <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-xs text-text-muted">Estimated delivery (days)</label>
            <input value={duration} onChange={(e) => setDuration(e.target.value)} inputMode="numeric" className={inputClass} />
          </div>
        </div>
        <div className="mt-4">
          <label className="mb-1 block text-xs text-text-muted">Notes and exclusions (shown to the client)</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} className={inputClass} />
        </div>
      </section>

<div className="flex flex-wrap items-center gap-4">
  <button
    type="button"
    onClick={submit}
    className="rounded-xl border border-border px-6 py-3 font-semibold text-text-primary transition hover:border-accent hover:text-accent disabled:opacity-50"
  >
    {pending ? "Saving..." : "Save draft"}
  </button>
  <button
    type="button"
    onClick={saveAndSend}
    className="rounded-xl bg-accent px-6 py-3 font-semibold text-background transition hover:opacity-90 disabled:opacity-50"
  >
    Save &amp; send to client
  </button>
  {locked && <span className="text-sm text-text-muted">This quotation can no longer be edited.</span>}
  {message && <span className={`text-sm ${message.ok ? "text-green-400" : "text-red-400"}`}>{message.text}</span>}
</div>
    </fieldset>
  );
}