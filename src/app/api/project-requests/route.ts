import { NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { sendNewRequestAlert, sendClientConfirmation } from "@/lib/norifications";


const OWNER_TYPES = ["INDIVIDUAL", "BUSINESS", "ORGANIZATION"] as const;
const CURRENCIES = ["NGN", "USD", "EUR", "GBP", "CAD", "AUD"] as const;
const FILE_CATEGORIES = ["LOGO", "REFERENCE", "DOCUMENT"];
const KEY_PATTERN = /^project-requests\/[0-9a-f-]{36}\/[A-Za-z0-9_.\-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const {
      client,
      projectOwnerType,
      websiteTypeId,
      industryId,
      otherWebsiteType,
      otherIndustry,
      projectName,
      businessName,
      businessDescription,
      businessServices,
      businessRegistrationNumber,
      businessAddress,
      countryOfOperation,
      projectGoals,
      otherProjectGoal,
      description,
      selectedFeatureIds,
      customFeatures,
      designStyle,
      designPreference,
      primaryColor,
      secondaryColor,
      accentColor,
      referenceWebsiteUrl,
      logoOption,
      additionalRequirements,
      hasContent,
      timeline,
      preferredContactMethod,
      whatsappCountryCode,
      whatsappNumber,
      messengerContact,
      telegramUsername,
      budget,
      currency,
      files,
    } = body;

    // ---------- basic validation ----------
    if (!client?.name?.trim() || !client?.email?.trim() || !client?.phone?.trim()) {
      return NextResponse.json(
        { error: "Name, email and phone number are required." },
        { status: 400 },
      );
    }

    if (!EMAIL_PATTERN.test(client.email.trim())) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 },
      );
    }

    if (!websiteTypeId) {
      return NextResponse.json(
        { error: "Website type is required." },
        { status: 400 },
      );
    }

    const ownerType = (OWNER_TYPES as readonly string[]).includes(projectOwnerType)
      ? (projectOwnerType as (typeof OWNER_TYPES)[number])
      : "BUSINESS";

    const isIndividual = ownerType === "INDIVIDUAL";

    if (!isIndividual) {
      if (!businessName?.trim()) {
        return NextResponse.json(
          { error: "Business or organization name is required." },
          { status: 400 },
        );
      }
      if (!countryOfOperation?.trim()) {
        return NextResponse.json(
          { error: "Country of operation is required." },
          { status: 400 },
        );
      }
      if (!Array.isArray(businessServices) || businessServices.length === 0) {
        return NextResponse.json(
          { error: "At least one service is required." },
          { status: 400 },
        );
      }
    }

    // ---------- budget and currency ----------
    const preferredCurrency = (CURRENCIES as readonly string[]).includes(currency)
      ? (currency as (typeof CURRENCIES)[number])
      : "NGN";

    const parsedBudget =
      budget !== undefined && budget !== null && String(budget).trim() !== ""
        ? Number(String(budget).replace(/,/g, ""))
        : null;

    const validBudget =
      parsedBudget !== null &&
      Number.isFinite(parsedBudget) &&
      parsedBudget > 0 &&
      parsedBudget < 10_000_000_000
        ? parsedBudget
        : null;

    // ---------- save everything in one transaction ----------
    const result = await prisma.$transaction(async (tx) => {
      const email = client.email.trim().toLowerCase();
      const clientCountry =
        client.country?.trim() || countryOfOperation?.trim() || null;

      let existingClient = await tx.client.findFirst({ where: { email } });

      if (!existingClient) {
        existingClient = await tx.client.create({
          data: {
            name: client.name.trim(),
            email,
            phone: client.phone.trim(),
            company: isIndividual ? null : businessName?.trim() || null,
            country: clientCountry,
          },
        });
      } else {
        existingClient = await tx.client.update({
          where: { id: existingClient.id },
          data: {
            name: client.name.trim(),
            phone: client.phone.trim(),
            company: isIndividual
              ? existingClient.company
              : businessName?.trim() || existingClient.company,
            country: clientCountry || existingClient.country,
          },
        });
      }

      const projectRequest = await tx.projectRequest.create({
        data: {
          clientId: existingClient.id,
          projectOwnerType: ownerType,

          websiteTypeId,
          otherWebsiteType,
          industryId: industryId || null,
          otherIndustry,

          projectName: projectName?.trim() || "Untitled Project",

          businessName: businessName?.trim() || null,
          businessDescription: businessDescription?.trim() || null,
          businessServices: Array.isArray(businessServices) ? businessServices : [],
          businessRegistrationNumber: businessRegistrationNumber?.trim() || null,
          businessAddress: businessAddress?.trim() || null,
          countryOfOperation: countryOfOperation?.trim() || null,

          projectGoals: Array.isArray(projectGoals) ? projectGoals : [],
          otherProjectGoal: otherProjectGoal?.trim() || null,
          description: description?.trim() || null,
          timeline: timeline || null,

          primaryColor: primaryColor?.trim() || null,
          secondaryColor: secondaryColor?.trim() || null,
          accentColor: accentColor?.trim() || null,
          designStyle: designStyle?.trim() || null,
          designPreference: designPreference?.trim() || null,
          referenceWebsiteUrl: referenceWebsiteUrl?.trim() || null,
          logoOption: logoOption || null,
          additionalRequirements: additionalRequirements?.trim() || null,
          hasContent: Boolean(hasContent),

          budget: validBudget,
          budgetCurrency: validBudget ? preferredCurrency : null,
          preferredCurrency,

          preferredContactMethod: preferredContactMethod || null,
          whatsappCountryCode: whatsappCountryCode || null,
          whatsappNumber: whatsappNumber || null,
          messengerContact: messengerContact || null,
          telegramUsername: telegramUsername || null,

          status: "SUBMITTED",
        },
      });

      // Selected predefined features
      if (Array.isArray(selectedFeatureIds) && selectedFeatureIds.length > 0) {
        await tx.projectRequestFeature.createMany({
          data: selectedFeatureIds.map((featureId: string) => ({
            projectRequestId: projectRequest.id,
            featureId,
          })),
          skipDuplicates: true,
        });
      }

      // Custom features
      if (Array.isArray(customFeatures) && customFeatures.length > 0) {
        const titles = customFeatures.filter(
          (f: unknown): f is string => typeof f === "string" && f.trim().length > 0,
        );
        if (titles.length > 0) {
          await tx.customFeature.createMany({
            data: titles.map((title: string) => ({
              projectRequestId: projectRequest.id,
              title: title.trim(),
              description: "Custom feature request",
            })),
          });
        }
      }

      // Uploaded files (already in private storage; we only record them)
      if (Array.isArray(files) && files.length > 0) {
        await tx.projectRequestFile.createMany({
          data: files
            .filter(
              (f: any) =>
                typeof f?.storageKey === "string" &&
                KEY_PATTERN.test(f.storageKey) &&
                typeof f?.fileUrl === "string" &&
                f.fileUrl.startsWith("https://") &&
                f.fileUrl.includes(".private.blob.vercel-storage.com/"),
            )
            .slice(0, 15)
            .map((f: any) => ({
              projectRequestId: projectRequest.id,
              fileName: String(f.fileName).slice(0, 200),
              fileUrl: f.fileUrl,
              storageKey: f.storageKey,
              fileType: typeof f.fileType === "string" ? f.fileType : null,
              fileSize: Number.isInteger(f.fileSize) ? f.fileSize : null,
              category: FILE_CATEGORIES.includes(f.category) ? f.category : "OTHER",
            })),
        });
      }

      return { projectRequest };
    });

   
   after(async () => {
  await Promise.allSettled([
    sendNewRequestAlert(result.projectRequest.id),
    sendClientConfirmation(result.projectRequest.id),
  ]);
});
    return NextResponse.json(
      {
        success: true,
        projectRequestId: result.projectRequest.id,
        message: "Your project request has been submitted successfully.",
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Project request submission failed:", error);

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      return NextResponse.json(
        { error: "We could not save your project request. Please try again." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}