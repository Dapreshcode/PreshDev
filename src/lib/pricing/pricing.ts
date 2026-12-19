import { prisma } from "@/lib/prisma";

export type EstimateLine = { label: string; amount: number; featureId?: string };
export type RequestEstimate = {
  base: EstimateLine | null;
  optional: EstimateLine[];
  unpricedOptional: string[]; // selected optional features with no price yet
  custom: string[];           // custom features, priced by hand
  included: string[];         // default features of the package
  subtotal: number;
  complete: boolean;          // false if anything still needs a manual price
  unpricedFeatures: { featureId: string; name: string }[];
};

export async function estimateRequest(projectRequestId: string): Promise<RequestEstimate | null> {
  const r = await prisma.projectRequest.findUnique({
    where: { id: projectRequestId },
    select: {
      websiteTypeId: true,
      websiteType: { select: { name: true } },
      selectedFeatures: { select: { featureId: true, feature: { select: { name: true } } } },
      customFeatures: { select: { title: true } },
    },
  });
  if (!r) return null;

  const [defaults, baseConfig] = await Promise.all([
    prisma.websiteTypeFeature.findMany({
      where: { websiteTypeId: r.websiteTypeId, isDefault: true },
      select: { featureId: true, feature: { select: { name: true } } },
    }),
    prisma.pricingConfiguration.findFirst({
      where: { pricingType: "WEBSITE_TYPE", websiteTypeId: r.websiteTypeId, isActive: true },
      select: { amount: true },
    }),
  ]);

  const defaultIds = new Set(defaults.map((d) => d.featureId));

  // A feature that is already part of the package is never charged again
  const optionalSelected = r.selectedFeatures.filter((s) => !defaultIds.has(s.featureId));

  const featureConfigs = optionalSelected.length
    ? await prisma.pricingConfiguration.findMany({
        where: {
          pricingType: "FEATURE",
          isActive: true,
          featureId: { in: optionalSelected.map((s) => s.featureId) },
        },
        select: { featureId: true, amount: true },
      })
    : [];

  const priceByFeature = new Map(
    featureConfigs.filter((c) => c.featureId).map((c) => [c.featureId as string, Number(c.amount.toString())]),
  );

  const optional: EstimateLine[] = [];
  const unpricedOptional: string[] = [];
  const unpricedFeatures: { featureId: string; name: string }[] = [];
for (const s of optionalSelected) {
  const price = priceByFeature.get(s.featureId);
  if (price === undefined) {
    unpricedOptional.push(s.feature.name);
    unpricedFeatures.push({ featureId: s.featureId, name: s.feature.name });
  } else {
    optional.push({ label: s.feature.name, amount: price, featureId: s.featureId });
  }
}

  const base = baseConfig
    ? { label: `${r.websiteType.name} package`, amount: Number(baseConfig.amount.toString()) }
    : null;

  const subtotal =
    Math.round(((base?.amount ?? 0) + optional.reduce((sum, l) => sum + l.amount, 0)) * 100) / 100;

  const custom = r.customFeatures.map((c) => c.title);

  return {
    base,
    optional,
    unpricedOptional,
    unpricedFeatures,
    custom,
    included: defaults.map((d) => d.feature.name),
    subtotal,
    complete: Boolean(base) && unpricedOptional.length === 0 && custom.length === 0,
  };
}