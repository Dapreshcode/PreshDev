import type { Prisma } from "@/generated/prisma/client";

export async function nextReceiptNumber(tx: Prisma.TransactionClient) {
  const prefix = `PD-R-${new Date().getFullYear()}-`;
  const last = await tx.payment.findFirst({
    where: { receiptNumber: { startsWith: prefix } },
    orderBy: { receiptNumber: "desc" },
    select: { receiptNumber: true },
  });
  const n = last?.receiptNumber ? parseInt(last.receiptNumber.slice(prefix.length), 10) + 1 : 1;
  return `${prefix}${String(n).padStart(4, "0")}`;
}

export async function nextProjectCode(tx: Prisma.TransactionClient) {
  const prefix = `PD-P-${new Date().getFullYear()}-`;
  const last = await tx.project.findFirst({
    where: { projectCode: { startsWith: prefix } },
    orderBy: { projectCode: "desc" },
    select: { projectCode: true },
  });
  const n = last ? parseInt(last.projectCode.slice(prefix.length), 10) + 1 : 1;
  return `${prefix}${String(n).padStart(4, "0")}`;
}