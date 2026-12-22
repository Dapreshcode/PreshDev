import { PLAN_SPLITS } from "@/lib/quotation/quotation-calc";

type Amount = { toString(): string };

export const toKobo = (v: Amount) => Math.round(Number(v.toString()) * 100);

export function remainingKobo(installment: {
  amount: Amount;
  payments: { status: string; amount: Amount }[];
}) {
  const paid = installment.payments
    .filter((p) => p.status === "SUCCESS")
    .reduce((sum, p) => sum + toKobo(p.amount), 0);
  return toKobo(installment.amount) - paid;
}

// First attempt: PD-Q-2026-0003-1, then ...-1B, -1C and so on
export function nextReference(quotationNumber: string, installmentNumber: number, attempt: number) {
  return `${quotationNumber}-${installmentNumber}` + (attempt === 1 ? "" : String.fromCharCode(64 + attempt));
}

export const PLAN_TEXT: Record<keyof typeof PLAN_SPLITS, string> = {
  FULL: "Full payment",
  TWO_INSTALLMENTS: `Two installments (${PLAN_SPLITS.TWO_INSTALLMENTS.join("/")})`,
  THREE_INSTALLMENTS: `Three installments (${PLAN_SPLITS.THREE_INSTALLMENTS.join("/")})`,
};