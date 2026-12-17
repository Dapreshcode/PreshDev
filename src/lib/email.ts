import { prisma } from "@/lib/prisma";

type Address = { email: string; name?: string };

type SendArgs = {
  to: Address;
  subject: string;
  html: string;
  text: string;
  template: string;
  replyTo?: Address;
  projectRequestId?: string;
};

export function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Never throws: email problems must never break the main flow.
export async function sendEmail(args: SendArgs): Promise<boolean> {
  const apiKey = process.env.BREVO_API_KEY;
  const fromEmail = process.env.EMAIL_FROM_ADDRESS;
  const fromName = process.env.EMAIL_FROM_NAME || "Presh Dev";

  let status: "SENT" | "FAILED" = "FAILED";
  let messageId: string | undefined;
  let error: string | undefined;

  try {
    if (!apiKey || !fromEmail) {
      throw new Error("Email is not configured (BREVO_API_KEY / EMAIL_FROM_ADDRESS).");
    }

    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [args.to],
        replyTo: args.replyTo,
        subject: args.subject,
        htmlContent: args.html,
        textContent: args.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Brevo ${res.status}: ${json?.message ?? "request failed"}`);

    status = "SENT";
    messageId = json?.messageId;
  } catch (e) {
    error = e instanceof Error ? e.message.slice(0, 500) : "Unknown email error";
    console.error("[email] send failed:", error);
  }

  try {
    await prisma.emailLog.create({
      data: {
        toEmail: args.to.email,
        subject: args.subject.slice(0, 200),
        template: args.template,
        status,
        providerMessageId: messageId,
        error,
        projectRequestId: args.projectRequestId,
      },
    });
  } catch (e) {
    console.error("[email] could not write log:", e);
  }

  return status === "SENT";
}