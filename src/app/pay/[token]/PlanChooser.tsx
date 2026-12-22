"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { choosePaymentPlan } from "./actions";
import { PLAN_SPLITS, splitPlan, type PlanType } from "@/lib/quotation/quotation-calc";
import { formatMoney } from "@/lib/admin/format";

export default function PlanChooser({
  token,
  totalKobo,
  currency,
}: {
  token: string;
  totalKobo: number;
  currency: string;
}) {
  const router = useRouter();
  const [plan, setPlan] = useState<PlanType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-surface p-6">
      <h2 className="text-lg font-semibold text-text-primary">How would you like to pay?</h2>

      <div className="space-y-3">
        {(Object.keys(PLAN_SPLITS) as PlanType[]).map((p) => {
          const schedule = splitPlan(totalKobo, p);
          return (
            <label
              key={p}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${plan === p ? "border-accent bg-accent/10" : "border-border"}`}
            >
              <input type="radio" name="plan" checked={plan === p} onChange={() => setPlan(p)} className="mt-1" />
              <div>
                <p className="text-sm font-medium text-text-primary">
                  {p === "FULL" ? "Full payment" : `${PLAN_SPLITS[p].length === 2 ? "Two" : "Three"} installments (${PLAN_SPLITS[p].join("/")})`}
                </p>
                <p className="text-xs text-text-muted">
                  {schedule.map((s) => formatMoney(s.amount / 100, currency)).join("  +  ")}
                </p>
              </div>
            </label>
          );
        })}
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <button
        type="button"
        disabled={!plan || pending}
        onClick={() =>
          startTransition(async () => {
            const result = await choosePaymentPlan(token, plan as string);
            if (result.ok) router.refresh();
            else setError(result.error);
          })
        }
        className="rounded-xl bg-accent px-6 py-3 font-semibold text-background transition hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Please wait..." : "Continue"}
      </button>
      <p className="text-xs text-text-muted">Once chosen, the plan can only be changed by contacting us.</p>
    </section>
  );
}