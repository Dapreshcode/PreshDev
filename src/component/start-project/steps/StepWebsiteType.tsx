import { useState } from "react";
import { useProjectWizard } from "@/context/projectWizardContext";
import { CheckCircle2 } from "lucide-react";

import type { WizardData } from "../wizardTypes";

interface StepWebsiteTypeProps {
  wizardData: WizardData;
}

 

export default function StepWebsiteType({
    wizardData,
}: StepWebsiteTypeProps) {

  const { websiteTypes } = wizardData;
  const sortedWebsiteTypes = [...websiteTypes].sort((a, b) => {
  if (a.slug === "other") return 1;
  if (b.slug === "other") return -1;

  return a.name.localeCompare(b.name);
});

  const { data, updateField, nextStep } = useProjectWizard();
//context destructuring to get the data, updateField and nextStep functions from the useProjectWizard hook
const ownerTypes = [
  {
    value: "INDIVIDUAL",
    title: "Individual",
    description:
      "For personal websites, portfolios, creators, and individual projects.",
  },
  {
    value: "BUSINESS",
    title: "Business",
    description:
      "For companies, startups, entrepreneurs, and commercial ventures.",
  },
  {
    value: "ORGANIZATION",
    title: "Organization",
    description:
      "For institutions, nonprofits, associations, and other organizations.",
  },
] as const;

  const [pendingId, setPendingId] = useState<string | null>(null);

 const handleSelect = (id: string) => {
  setPendingId(id);
  updateField("websiteTypeId", id);

  const selectedType = websiteTypes.find(
    (type) => type.id === id
  );

  if (selectedType?.slug === "other") {
    setPendingId(null);
    return;
  }
  // small delay so the user sees the selection register
    // before the next step slides in

  setTimeout(() => {
    nextStep();
    setPendingId(null);
  }, 250);
};

  return (
  <div className="space-y-10">
    <section>
      <div className="mb-5">
        <h2 className="text-xl font-semibold text-text-primary">
          Who is this project for?
        </h2>

        <p className="mt-2 text-sm leading-6 text-text-muted">
          This helps us ask questions relevant to your project.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {ownerTypes.map((owner) => {
          const selected = data.projectOwnerType === owner.value;

          return (
            <button
              key={owner.value}
              type="button"
              aria-pressed={selected}
              onClick={() =>
                updateField("projectOwnerType", owner.value)
              }
              className={`
                rounded-2xl border p-5 text-left transition-all duration-200
                ${
                  selected
                    ? "border-yellow-400 bg-yellow-400/5 ring-2 ring-yellow-400/20"
                    : "border-slate-700 hover:border-yellow-400 hover:bg-slate-900"
                }
              `}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold text-text-primary">
                  {owner.title}
                </h3>

                {selected && (
                  <CheckCircle2
                    className="text-yellow-400"
                    size={20}
                  />
                )}
              </div>

              <p className="mt-3 text-sm leading-6 text-text-muted">
                {owner.description}
              </p>
            </button>
          );
        })}
      </div>
    </section>

    {/* Keep your existing website-type grid here */}
    <div className="grid gap-6 md:grid-cols-2">
      {sortedWebsiteTypes.map((type) => {
        const selected = data.websiteTypeId === type.id || pendingId === type.id;

        return (
          <button
            key={type.id}
            type="button"
            onClick={() => handleSelect(type.id)}
            className={`
              rounded-2xl border p-6 text-left transition-all duration-200
              ${
                selected
                  ? "border-yellow-400 bg-yellow-400/5 ring-2 ring-yellow-400/20"
                  : "border-slate-700 hover:border-yellow-400 hover:bg-slate-900"
              }
            `}
          >
            <div className="flex items-start justify-between">
              <h3 className="text-xl font-semibold text-text-primary">
                {type.name}
              </h3>

              {selected && (
                <span className="rounded-full bg-yellow-400 px-3 py-1 text-xs font-semibold text-slate-900">
                  <CheckCircle2 />
                </span>
              )}
            </div>

            <p className="mt-3 text-sm leading-7 text-text-muted">
              {type.description}
            </p>

            <div className="mt-6">
              <p className="mb-3 text-sm font-semibold text-text-secondary">
                Included Features
              </p>

              <ul className="space-y-2">
                {type.features.map((websiteTypeFeature) => (
                  <li
                    key={websiteTypeFeature.feature.id}
                    className="flex items-center gap-2 text-sm text-text-muted"
                  >
                    <span className="text-yellow-400">✓</span>
                    {websiteTypeFeature.feature.name}
                  </li>
                ))}
              </ul>
             
            </div>
             {selected && type.slug === "other" && (
  <div
    className="mt-5"
    onClick={(event) => event.stopPropagation()}
  >
    <label
      htmlFor="other-website-type"
      className="mb-2 block text-sm font-medium text-text-secondary"
    >
      What type of website do you have in mind?
    </label>

    <input
      id="other-website-type"
      type="text"
      value={data.otherWebsiteType}
      onChange={(event) =>
        updateField("otherWebsiteType", event.target.value)
      }
      placeholder="e.g. Real estate property listing website"
      className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-text-primary outline-none transition focus:border-accent focus:ring-1 focus:ring-accent"
    />
  </div>
)}
          </button>
        );
      })}
    </div>
  </div>
);
}