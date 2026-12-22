import { NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { getAdminOrNull } from "@/lib/auth/admin-auth";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await getAdminOrNull();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const proof = await prisma.paymentProof.findUnique({
      where: { id },
      select: { storageKey: true, fileName: true },
    });
    if (!proof?.storageKey) return new NextResponse("Not found", { status: 404 });

    const result = await get(proof.storageKey, {
      access: "private",
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    if (!result || result.statusCode !== 200 || !result.stream) {
      return new NextResponse("File not found in storage", { status: 404 });
    }

    const safeName = proof.fileName.replace(/[^\w.\- ]+/g, "_");
    return new NextResponse(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType ?? "application/octet-stream",
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[admin/payment-proofs] download failed:", error);
    return NextResponse.json({ error: "Could not download file." }, { status: 500 });
  }
}