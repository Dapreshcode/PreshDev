import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/admin-auth";
import PriceInput from "./PriceInput";

const CATEGORY_LABELS: Record<string, string> = {
  DEFAULT: "Standard (all websites)",
  WEBSITE: "Business website",
  ECOMMERCE: "E-commerce",
  BLOG: "Blog / content",
  PORTFOLIO: "Portfolio",
  SOFTWARE: "Custom web application",
  INDUSTRY: "Industry-specific",
  REAL_ESTATE: "Real estate",
  CUSTOM: "Custom",
};

export default async function PricingPage() {
  await requireAdmin();

  const [websiteTypes, features, configs] = await Promise.all([
    prisma.websiteType.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        features: { where: { isDefault: true }, select: { id: true } },
      },
    }),
    prisma.feature.findMany({
      where: { isActive: true },
      orderBy: [{ category: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        category: true,
        websiteTypes: {
          select: { isDefault: true, websiteType: { select: { name: true } } },
        },
        industryFeatures: { select: { industry: { select: { name: true } } } },
      },
    }),
    prisma.pricingConfiguration.findMany({
      where: { isActive: true, pricingType: { in: ["WEBSITE_TYPE", "FEATURE"] } },
      select: { pricingType: true, websiteTypeId: true, featureId: true, amount: true },
    }),
  ]);

  const typePrice = new Map<string, string>();
  const featurePrice = new Map<string, string>();
  for (const c of configs) {
    if (c.pricingType === "WEBSITE_TYPE" && c.websiteTypeId) {
      typePrice.set(c.websiteTypeId, c.amount.toString());
    }
    if (c.pricingType === "FEATURE" && c.featureId) {
      featurePrice.set(c.featureId, c.amount.toString());
    }
  }

  // Group features by category
  const groups = new Map<string, typeof features>();
  for (const f of features) {
    const list = groups.get(f.category) ?? [];
    list.push(f);
    groups.set(f.category, list);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Pricing</h1>
        <p className="mt-1 text-sm text-text-muted">
          Prices are in NGN. Changing a price affects new estimates and quotations only. Quotations
          already sent keep the amounts they were issued with.
        </p>
      </div>

      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold text-text-primary">Base packages</h2>
        <p className="mt-1 mb-4 text-sm text-text-muted">
          The starting price of each website type. Its default features are already included.
        </p>
        <ul className="divide-y divide-border/60">
          {websiteTypes.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium text-text-primary">{t.name}</p>
                <p className="text-xs text-text-muted">
                  {t.slug === "other"
                    ? "Catch-all type, usually priced by hand in the quotation"
                    : `${t.features.length} default features included`}
                </p>
              </div>
              <PriceInput kind="WEBSITE_TYPE" targetId={t.id} initial={typePrice.get(t.id) ?? ""} />
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold text-text-primary">Optional feature add-ons</h2>
        <p className="mt-1 text-sm text-text-muted">
          Charged only when a client selects the feature and it isn't already a default for their
          website type. Leave blank if you'd rather price it by hand. Custom features are never priced
          here.
        </p>

        <div className="mt-5 space-y-6">
          {[...groups.entries()].map(([category, list]) => (
            <div key={category}>
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-text-muted">
                {CATEGORY_LABELS[category] ?? category}
              </h3>
              <ul className="divide-y divide-border/60">
                {list.map((f) => {
                  const defaultFor = f.websiteTypes.filter((w) => w.isDefault).map((w) => w.websiteType.name);
                  const optionalFor = f.websiteTypes.filter((w) => !w.isDefault).map((w) => w.websiteType.name);
                  const industries = f.industryFeatures.map((i) => i.industry.name);
                  const alwaysIncluded = defaultFor.length > 0 && optionalFor.length === 0 && industries.length === 0;

                  return (
                    <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-text-primary">{f.name}</p>
                        <p className="text-xs text-text-muted">
                          {defaultFor.length > 0 && `Included in: ${defaultFor.join(", ")}. `}
                          {optionalFor.length > 0 && `Optional for: ${optionalFor.join(", ")}. `}
                          {industries.length > 0 && `Industries: ${industries.join(", ")}.`}
                        </p>
                      </div>
                      {alwaysIncluded ? (
                        <span className="text-xs text-text-muted">Always included, never charged</span>
                      ) : (
                        <PriceInput kind="FEATURE" targetId={f.id} initial={featurePrice.get(f.id) ?? ""} />
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}