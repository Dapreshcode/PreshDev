"use client";

import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useState } from "react";
import { uploadProjectFiles } from "@/lib/upload-project-files";

import { useProjectWizard } from "@/hooks/useProjectWizard";

interface StepProjectSubmitProps {
  onSuccess: (result: {
    projectRequestId: string;
    projectCode?: string;
  }) => void;
}

export default function StepProjectSubmit({
  onSuccess,
}: StepProjectSubmitProps) {
  const { data } = useProjectWizard();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);

    try {
      // 1. Upload files first (nothing is saved if this fails)
      let files: Awaited<ReturnType<typeof uploadProjectFiles>> = [];
      try {
        const [logos, others] = await Promise.all([
          uploadProjectFiles(data.logoFiles, "LOGO"),
          uploadProjectFiles(data.files, "OTHER"),
        ]);
        files = [...logos, ...others];
      }
        catch (uploadError) {
  console.error("File upload failed:", uploadError);
  throw new Error(
    process.env.NODE_ENV === "development" && uploadError instanceof Error
      ? `File upload failed: ${uploadError.message}`
      : "We couldn't upload your files. Please check your connection and try again.",
  );
}

      // 2. Save the request
      const response = await fetch("/api/project-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client: {
            name: data.clientName,
            email: data.clientEmail,
            phone: `${data.clientPhoneCountryCode} ${data.clientPhone}`.trim(),
            country: data.clientCountry,
          },
          projectOwnerType: data.projectOwnerType,
          websiteTypeId: data.websiteTypeId,
          industryId: data.industryId || null,
          otherWebsiteType: data.otherWebsiteType,
          otherIndustry: data.otherIndustry,
          projectName: data.projectName,
          businessName: data.businessName,
          businessDescription: data.businessDescription,
          businessServices: data.servicesOffered,
          businessRegistrationNumber: data.businessRegistrationNumber,
          businessAddress: data.businessAddress,
          countryOfOperation: data.countryOfOperation,
          projectGoals: data.projectGoals,
          otherProjectGoal: data.otherProjectGoal,
          description: data.description,
          selectedFeatureIds: data.selectedFeatureIds,
          customFeatures: data.customFeatures,
          designStyle: data.designStyle,
          designPreference: data.designPreference,
          primaryColor: data.primaryColor,
          secondaryColor: data.secondaryColor,
          accentColor: data.accentColor,
          referenceWebsiteUrl: data.referenceWebsiteUrl,
          logoOption: data.logoOption,
          additionalRequirements: data.additionalRequirements,
          hasContent: data.hasContent,
          timeline: data.timeline,
          budget: data.budget,
          currency: data.currency,
          preferredContactMethod: data.preferredContactMethod,
          whatsappCountryCode: data.whatsAppCountryCode,
          whatsappNumber: data.whatsappNumber,
          messengerContact: data.messengerContact,
          telegramUsername: data.telegramUsername,
          files,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.error || "Unable to submit project request.");
      }

      onSuccess({
        projectRequestId: result.projectRequestId,
        projectCode: result.projectCode,
      });
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while submitting your request.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={submitting}
        className="inline-flex items-center gap-2"
      >
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Send className="h-4 w-4" />
        )}
        {submitting ? "Submitting..." : "Submit Project"}
      </button>

      <CheckCircle2 className="hidden" aria-hidden="true" />
    </div>
  );
}