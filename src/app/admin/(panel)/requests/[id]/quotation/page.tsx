import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/admin-auth";
import { estimateRequest } from "@/lib/pricing/pricing";
import QuotationEditor, { type EditorInitial } from "./QuotationEditor";
import QuotationStatusPanel from "./QuotationStatusPanel";
import { formatDateTime } from "@/lib/admin/format";

export default async function QuotationPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;

  const r = await prisma.projectRequest.findUnique({
    where: { id },
    select: {
      id: true,
      projectName: true,
      status: true,
      preferredCurrency: true,
      websiteType: { select: { name: true } },
      client: { select: { name: true } },
      quotation: {
        select: {
          quotationNumber: true,
          status: true,
          discount: true,
          taxPercentage: true,
          validUntil: true,
          estimatedDuration: true,
          notes: true,
          items: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
          paymentPlan: { select: { type: true } },
          accessToken: true, acceptedName: true, acceptedAt: true, declineReason: true,
        },
      },
    },
  });
  if (!r) notFound();

  const settings = await prisma.businessSettings.findFirst({
    select: { taxEnabled: true, taxPercentage: true, quotationValidityDays: true },
  });

  const validityDays = settings?.quotationValidityDays ?? 14;
  const defaultValidUntil = new Date(Date.now() + validityDays * 86_400_000).toISOString().slice(0, 10);
  const defaultTax = settings?.taxEnabled && settings.taxPercentage ? settings.taxPercentage.toString() : "";

  let initial: EditorInitial;
  const q = r.quotation;

  if (q) {
    initial = {
      items: q.items.map((i) => ({
        itemType: i.itemType,
        title: i.title,
        description: i.description ?? "",
        quantity: String(i.quantity),
        unitPrice: i.unitPrice.toString(),
        recurringLabel: i.recurringLabel ?? "",
        featureId: i.featureId,
      })),
      discount: q.discount ? q.discount.toString() : "",
      taxPercent: q.taxPercentage ? q.taxPercentage.toString() : "",
      planType: q.paymentPlan?.type ?? "TWO_INSTALLMENTS",
      validUntil: q.validUntil ? q.validUntil.toISOString().slice(0, 10) : defaultValidUntil,
      estimatedDuration: q.estimatedDuration ? String(q.estimatedDuration) : "",
      notes: q.notes ?? "",
    };
  } else {
    const estimate = await estimateRequest(r.id);
    const items: EditorInitial["items"] = [];

    items.push({
      itemType: "BASE",
      title: estimate?.base?.label ?? `${r.websiteType.name} package`,
      description: estimate?.included.length
        ? `Includes: ${estimate.included.join(", ")}`.slice(0, 900)
        : "",
      quantity: "1",
      unitPrice: estimate?.base ? String(estimate.base.amount) : "",
      recurringLabel: "",
      featureId: null,
    });

    for (const line of estimate?.optional ?? []) {
      items.push({ itemType: "FEATURE", title: line.label, description: "", quantity: "1", unitPrice: String(line.amount), recurringLabel: "", featureId: line.featureId ?? null });
    }
    for (const f of estimate?.unpricedFeatures ?? []) {
      items.push({ itemType: "FEATURE", title: f.name, description: "", quantity: "1", unitPrice: "", recurringLabel: "", featureId: f.featureId });
    }
    for (const title of estimate?.custom ?? []) {
      items.push({ itemType: "CUSTOM", title, description: "", quantity: "1", unitPrice: "", recurringLabel: "", featureId: null });
    }

    initial = {
      items,
      discount: "",
      taxPercent: defaultTax,
      planType: "TWO_INSTALLMENTS",
      validUntil: defaultValidUntil,
      estimatedDuration: "",
      notes: "",
    };
  }

  const closed = ["REJECTED", "CONVERTED"].includes(r.status);

  const base = process.env.BETTER_AUTH_URL ?? "";
  const link =
  q && q.accessToken && (q.status === "SENT" || q.status === "VIEWED")
    ? `${base}/q/${q.accessToken}`
    : null;
  const note =
  q?.status === "ACCEPTED" && q.acceptedAt
    ? `Accepted by ${q.acceptedName} on ${formatDateTime(q.acceptedAt)}`
    : q?.status === "REJECTED" && q.declineReason
      ? `Reason given: ${q.declineReason}`
      : null;

  return (
    <div className="space-y-6">
      <Link href={`/admin/requests/${r.id}`} className="text-sm text-text-muted hover:text-accent">
        ← Back to request
      </Link>

      <div>
        <h1 className="text-2xl font-semibold text-text-primary">
          {q ? `Quotation ${q.quotationNumber}` : "New quotation"}
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          {r.projectName} · {r.client.name}
          {q ? ` · ${q.status.toLowerCase()}` : ""}
        </p>
      </div>

      {r.preferredCurrency !== "NGN" && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-400">
          This client asked for {r.preferredCurrency}. Quotations are in NGN for now, so agree the
          amount with the client before sending.
        </p>
      )}

      {q && q.status !== "DRAFT" && (
      <QuotationStatusPanel requestId={r.id} status={q.status} link={link} note={note} />
      )}

      {closed ? (
        <p className="text-sm text-text-muted">This request is closed. Reopen it before creating a quotation.</p>
      ) : (
        <QuotationEditor requestId={r.id} initial={initial} locked={Boolean(q && q.status !== "DRAFT")} />
      )}
    </div>
  );
}