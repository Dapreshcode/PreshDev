import { upload } from "@vercel/blob/client";

export type UploadedFile = {
  storageKey: string;
  fileUrl: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  category: "LOGO" | "REFERENCE" | "DOCUMENT" | "OTHER";
};

export async function uploadProjectFiles(
  files: File[],
  category: UploadedFile["category"] = "OTHER",
): Promise<UploadedFile[]> {
  const batchId = crypto.randomUUID();

  return Promise.all(
    files.map(async (file) => {
      const safeName = file.name.replace(/[^\w.\-]+/g, "_").slice(-100);

      const blob = await upload(`project-requests/${batchId}/${safeName}`, file, {
        access: "private",
        handleUploadUrl: "/api/uploads",
      });

      return {
        storageKey: blob.pathname,
        fileUrl: blob.url,
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        category,
      };
    }),
  );
}




export type UploadedProof = {
  storageKey: string;
  fileUrl: string;
  fileName: string;
  fileType: string;
  fileSize: number;
};

export async function uploadPaymentProofs(files: File[]): Promise<UploadedProof[]> {
  const batchId = crypto.randomUUID();
  return Promise.all(
    files.map(async (file) => {
      const safeName = file.name.replace(/[^\w.\-]+/g, "_").slice(-100);
      const blob = await upload(`payment-proofs/${batchId}/${safeName}`, file, {
        access: "private",
        handleUploadUrl: "/api/uploads",
      });
      return {
        storageKey: blob.pathname,
        fileUrl: blob.url,
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      };
    }),
  );
}