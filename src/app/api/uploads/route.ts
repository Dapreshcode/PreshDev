import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";

const PROJECT_TYPES = [
  "image/png", "image/jpeg", "image/webp", "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const PROOF_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"];

export async function POST(request: Request) {
  
 

  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const json = await handleUpload({
      body,
      request,
     onBeforeGenerateToken: async (pathname) => {
  const segments = pathname.split("/");
  const isProject = pathname.startsWith("project-requests/");
  const isProof = pathname.startsWith("payment-proofs/");
  if ((!isProject && !isProof) || segments.includes("..")) {
    throw new Error("Invalid upload path.");
  }
  return {
    allowedContentTypes: isProof ? PROOF_TYPES : PROJECT_TYPES,
    maximumSizeInBytes: 10 * 1024 * 1024,
    addRandomSuffix: true,
  };
},
      onUploadCompleted: async () => {},
    });

    return NextResponse.json(json);
  } catch (error) {
    console.error("[uploads] token generation failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Upload failed." },
      { status: 400 },
    );
  }
}