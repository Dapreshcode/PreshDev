export const PLAN_SPLITS = {
  FULL: [100],
  TWO_INSTALLMENTS: [50, 50],
  THREE_INSTALLMENTS: [50, 30, 20],
} as const;

export type PlanType = keyof typeof PLAN_SPLITS;

export const toKobo = (n: number) => Math.round(n * 100);

export function calculateTotals(
  items: { quantity: number; unitPrice: number }[],
  discount: number,
  taxPercent: number,
) {
  const subtotal = items.reduce((sum, i) => sum + i.quantity * toKobo(i.unitPrice), 0);
  const discountKobo = Math.min(toKobo(discount), subtotal);
  const taxable = subtotal - discountKobo;
  const tax = Math.round((taxable * taxPercent) / 100);
  return { subtotal, discount: discountKobo, tax, total: taxable + tax }; // all in kobo
}

export function splitPlan(totalKobo: number, plan: PlanType) {
  const percentages = PLAN_SPLITS[plan];
  let allocated = 0;
  return percentages.map((percentage, index) => {
    const isLast = index === percentages.length - 1;
    const amount = isLast ? totalKobo - allocated : Math.round((totalKobo * percentage) / 100);
    allocated += amount;
    return { installmentNumber: index + 1, percentage, amount };
  });
}