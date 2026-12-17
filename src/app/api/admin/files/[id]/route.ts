import { NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { getAdminOrNull } from "@/lib/auth/admin-auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await getAdminOrNull();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const file = await prisma.projectRequestFile.findUnique({
      where: { id },
      select: { storageKey: true, fileName: true },
    });

    console.log("[admin/files] lookup:", { id, storageKey: file?.storageKey });
    if (!file?.storageKey) return new NextResponse("Not found", { status: 404 });

    const result = await get(file.storageKey, {
  access: "private",
  token: process.env.BLOB_READ_WRITE_TOKEN,
  });
    console.log("[admin/files] blob result:", result ? result.statusCode : null);

    if (!result || result.statusCode !== 200 || !result.stream) {
      return new NextResponse("File not found in storage", { status: 404 });
    }

    const safeName = file.fileName.replace(/[^\w.\- ]+/g, "_");

    return new NextResponse(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType ?? "application/octet-stream",
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[admin/files] download failed:", error);
    return NextResponse.json({ error: "Could not download file." }, { status: 500 });
  }
}