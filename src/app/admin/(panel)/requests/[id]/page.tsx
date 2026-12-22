import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/admin-auth";
import {
  formatDateTime,
  formatFileSize,
  formatMoney,
  safeExternalUrl,
} from "@/lib/admin/format";
import StatusBadge from "@/component/admin/StatusBadge";
import StatusForm from "./StatusForm";
import { estimateRequest } from "@/lib/pricing/pricing";

const LOCKED = ["QUOTED", "ACCEPTED", "CONVERTED"];

const TIMELINES: Record<string, string> = {
  ONE_TO_SEVEN_DAYS: "1–7 days",
  ONE_TO_THREE_WEEKS: "1–3 weeks",
  THREE_TO_SIX_WEEKS: "3–6 weeks",
  MORE_THAN_SIX_WEEKS: "More than 6 weeks",
  FLEXIBLE: "Flexible",
};

const OWNER_TYPES: Record<string, string> = {
  INDIVIDUAL: "Individual",
  BUSINESS: "Business",
  ORGANIZATION: "Organization",
};

const LOGO: Record<string, string> = {
  HAVE_LOGO: "Has a logo",
  NEED_LOGO: "Needs a logo",
  NO_LOGO: "No logo needed",
};



function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="mb-4 text-lg font-semibold text-text-primary">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-text-muted">{label}</p>
      <div className="mt-1 whitespace-pre-wrap text-sm leading-6 text-text-primary">
        {children || "—"}
      </div>
    </div>
  );
}

export default async function RequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const r = await prisma.projectRequest.findUnique({
    where: { id },
    include: {
      client: true,
      websiteType: true,
      industry: true,
      selectedFeatures: { include: { feature: true } },
      customFeatures: true,
      files: { orderBy: { createdAt: "asc" } },
      quotation: { select: { id: true, quotationNumber: true, status: true } },
    },
  });

  if (!r) notFound();

  const defaultFeatures = await prisma.websiteTypeFeature.findMany({
  where: { websiteTypeId: r.websiteTypeId, isDefault: true },
  select: { feature: { select: { id: true, name: true } } },
  orderBy: { feature: { name: "asc" } },
});

  //pricing
  const estimate = await estimateRequest(r.id);

   const defaultIds = new Set(defaultFeatures.map((d) => d.feature.id));
// Selected features, minus any that are already defaults (avoids duplicates)
  const additionalFeatures = r.selectedFeatures
  .map((s) => s.feature)
  .filter((f) => !defaultIds.has(f.id));

  const isIndividual = r.projectOwnerType === "INDIVIDUAL";
  const referenceUrl = safeExternalUrl(r.referenceWebsiteUrl);

  // WhatsApp link (digits only, no leading zero on the national part)
  let whatsappLink: string | null = null;
  if (r.whatsappNumber) {
    const national = r.whatsappNumber.replace(/\D/g, "").replace(/^0+/, "");
    const code = (r.whatsappCountryCode ?? "").replace(/\D/g, "");
    if (national) whatsappLink = `https://wa.me/${code}${national}`;
  }

  const contactDetail = (() => {
    switch (r.preferredContactMethod) {
      case "EMAIL": return r.client.email;
      case "PHONE": return r.client.phone;
      case "WHATSAPP": return r.whatsappNumber ? `${r.whatsappCountryCode ?? ""} ${r.whatsappNumber}`.trim() : null;
      case "FACEBOOK_MESSENGER": return r.messengerContact;
      case "TELEGRAM": return r.telegramUsername ? `@${r.telegramUsername}` : null;
      default: return null;
    }
  })();

  const goals = [...r.projectGoals.filter((g) => g !== "Other")];
  if (r.projectGoals.includes("Other") && r.otherProjectGoal) goals.push(r.otherProjectGoal);

//payments related to this request
  const payments = await prisma.payment.findMany({
  where: { paymentInstallment: { paymentPlan: { quotation: { projectRequestId: r.id } } } },
  orderBy: { createdAt: "asc" },
  select: { id: true, status: true, amount: true, currency: true, receiptNumber: true, paymentReference: true },
});

  return (
    <div className="space-y-6">
      <Link href="/admin/requests" className="text-sm text-text-muted hover:text-accent">
        ← All requests
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">{r.projectName}</h1>
          <p className="mt-1 text-sm text-text-muted">
            Submitted {formatDateTime(r.createdAt)} · Ref {r.id.slice(-8).toUpperCase()}
          </p>
        </div>
        <StatusBadge status={r.status} />
      </div>

      <Section title="Status">
        <StatusForm requestId={r.id} current={r.status} locked={LOCKED.includes(r.status)} />
        <div className="flex flex-wrap items-center gap-4">
          <p className="text-sm text-text-muted">
            {r.quotation
              ? `Quotation ${r.quotation.quotationNumber} (${r.quotation.status.toLowerCase()})`
              : "No quotation yet."}
          </p>
          <Link
            href={`/admin/requests/${r.id}/quotation`}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-background transition hover:opacity-90"
          >
            {r.quotation ? "Open quotation" : "Create quotation"}
          </Link>
        </div>
      </Section>

      <Section title="Client">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Name">{r.client.name}</Field>
          <Field label="Email">
            <a href={`mailto:${r.client.email}`} className="text-accent hover:underline">
              {r.client.email}
            </a>
          </Field>
          <Field label="Phone">
            {r.client.phone && (
              <a href={`tel:${r.client.phone.replace(/\s/g, "")}`} className="text-accent hover:underline">
                {r.client.phone}
              </a>
            )}
          </Field>
          <Field label="Country">{r.client.country}</Field>
          <Field label="Preferred contact">
            {r.preferredContactMethod?.replace("_", " ").toLowerCase()}
            {contactDetail ? ` — ${contactDetail}` : ""}
          </Field>
          {whatsappLink && (
            <Field label="WhatsApp">
              <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                Open chat
              </a>
            </Field>
          )}
        </div>
      </Section>

      <Section title="Project">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Owner type">{OWNER_TYPES[r.projectOwnerType]}</Field>
          <Field label="Website type">
            {r.websiteType.slug === "other" ? r.otherWebsiteType || r.websiteType.name : r.websiteType.name}
          </Field>
          <Field label="Industry">
            {r.industry?.slug === "other" ? r.otherIndustry || r.industry.name : r.industry?.name}
          </Field>
          <Field label="Timeline">{r.timeline ? TIMELINES[r.timeline] : null}</Field>
          <Field label="Has content ready">{r.hasContent ? "Yes" : "No"}</Field>
        </div>
        <Field label="Goals">{goals.join(", ")}</Field>
        <Field label="Description">{r.description}</Field>
        <Field label="Additional requirements">{r.additionalRequirements}</Field>
      </Section>

      <Section title="Budget">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Client's budget">{formatMoney(r.budget, r.budgetCurrency)}</Field>
          <Field label="Preferred currency">{r.preferredCurrency}</Field>
        </div>
      </Section>

      {estimate && (
  <Section title="Price estimate (NGN)">
    {estimate.base ? (
      <div className="flex justify-between text-sm text-text-primary">
        <span>{estimate.base.label}</span>
        <span>{formatMoney(estimate.base.amount, "NGN")}</span>
      </div>
    ) : (
      <p className="text-sm text-amber-400">
        No base price is set for this website type. Set it on the Pricing page, or price it by hand.
      </p>
    )}

   {/**pricing  */}
    {estimate.optional.map((l) => (
      <div key={l.label} className="flex justify-between text-sm text-text-primary">
        <span>+ {l.label}</span>
        <span>{formatMoney(l.amount, "NGN")}</span>
      </div>
    ))}

    <div className="flex justify-between border-t border-border pt-3 font-semibold text-text-primary">
      <span>Estimated subtotal</span>
      <span>{formatMoney(estimate.subtotal, "NGN")}</span>
    </div>

    {estimate.unpricedOptional.length > 0 && (
      <p className="text-sm text-text-muted">
        Selected but not priced yet: {estimate.unpricedOptional.join(", ")}
      </p>
    )}
    {estimate.custom.length > 0 && (
      <p className="text-sm text-text-muted">
        Custom features to assess by hand: {estimate.custom.join(", ")}
      </p>
    )}
    <p className="text-xs text-text-muted">
      Excludes domain, hosting, custom work, discount and tax, which you add in the quotation.
      {r.budget && r.budgetCurrency === "NGN" ? ` Client budget: ${formatMoney(r.budget, "NGN")}.` : ""}
    </p>
  </Section>
)}

      {!isIndividual && (
        <Section title={r.projectOwnerType === "ORGANIZATION" ? "Organization" : "Business"}>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Name">{r.businessName}</Field>
            <Field label="Registration number">{r.businessRegistrationNumber}</Field>
            <Field label="Country of operation">{r.countryOfOperation}</Field>
            <Field label="Address">{r.businessAddress}</Field>
          </div>
          <Field label="Description">{r.businessDescription}</Field>
          <Field label="Services">{r.businessServices.join(", ")}</Field>
        </Section>
      )}
      {isIndividual && r.businessDescription && (
        <Section title="About the client">
          <Field label="Description">{r.businessDescription}</Field>
        </Section>
      )}

            <Section title="Features">
        <Field label="Included by default (website type)">
            {defaultFeatures.map((d) => d.feature.name).join(", ")}
        </Field>
        <Field label="Additional features selected">
            {additionalFeatures.map((f) => f.name).join(", ")}
        </Field>
        <Field label="Custom features">
            {r.customFeatures.map((f) => f.title).join(", ")}
        </Field>
        </Section>

      <Section title="Design">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Style">{r.designPreference?.replaceAll("_", " ").toLowerCase()}</Field>
          <Field label="Logo">{r.logoOption ? LOGO[r.logoOption] : null}</Field>
          <Field label="Colours">
            <div className="flex gap-2">
              {[r.primaryColor, r.secondaryColor, r.accentColor]
                .filter((c): c is string => Boolean(c))
                .map((c) => (
                  <span key={c} className="text-xs text-text-muted">{c}</span>
                ))}
            </div>
          </Field>
          <Field label="Reference website">
            {referenceUrl ? (
              <a href={referenceUrl} target="_blank" rel="noopener noreferrer" className="break-all text-accent hover:underline">
                {referenceUrl}
              </a>
            ) : (
              r.referenceWebsiteUrl
            )}
          </Field>
        </div>
      </Section>

      <Section title="Files">
        {r.files.length === 0 ? (
          <p className="text-sm text-text-muted">No files attached.</p>
        ) : (
          <ul className="space-y-2">
            {r.files.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-4 rounded-xl border border-border p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm text-text-primary">{f.fileName}</p>
                  <p className="text-xs text-text-muted">
                    {f.category.toLowerCase()} {f.fileSize ? `· ${formatFileSize(f.fileSize)}` : ""}
                  </p>
                </div>
                <a
                  href={`/api/admin/files/${f.id}`}
                  className="shrink-0 text-sm text-accent hover:underline"
                >
                  Download
                </a>
              </li>
            ))}
          </ul>
        )}
      </Section>


          {payments.length > 0 && (
      <Section title="Payments">
        <ul className="space-y-2">
          {payments.map((pay) => (
            <li key={pay.id} className="flex items-center justify-between gap-4 text-sm">
              <Link href={`/admin/payments/${pay.id}`} className="text-accent hover:underline">
                {pay.receiptNumber ?? pay.paymentReference}
              </Link>
              <span className="text-text-muted">{pay.status.replaceAll("_", " ").toLowerCase()}</span>
              <span className="text-text-primary">{formatMoney(pay.amount, pay.currency)}</span>
            </li>
          ))}
        </ul>
      </Section>
    )}
    </div>
  );
}