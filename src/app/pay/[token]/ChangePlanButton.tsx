"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resetPaymentPlan } from "./actions";

export default function ChangePlanButton({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="mt-3">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Choose a different payment option?")) return;
          startTransition(async () => {
            const result = await resetPaymentPlan(token);
            if (result.ok) router.refresh();
            else setError(result.error);
          });
        }}
        className="text-sm text-accent hover:underline disabled:opacity-50"
      >
        {pending ? "Working..." : "Change payment option"}
      </button>
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}