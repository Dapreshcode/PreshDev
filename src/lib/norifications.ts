import { prisma } from "@/lib/prisma";
import { escapeHtml, sendEmail } from "@/lib/email";
import { formatMoney, formatDate } from "@/lib/admin/format";


export async function sendNewRequestAlert(projectRequestId: string) {
  const to = process.env.ADMIN_NOTIFY_EMAIL;
if (!to) {
  console.warn("[email] ADMIN_NOTIFY_EMAIL is not set; skipping alert");
  return;
}

  const r = await prisma.projectRequest.findUnique({
    where: { id: projectRequestId },
    select: {
      id: true,
      projectName: true,
      projectOwnerType: true,
      budget: true,
      budgetCurrency: true,
      createdAt: true,
      client: { select: { name: true } },
      websiteType: { select: { name: true } },
    },
  });
  if (!r) return;

  const ref = r.id.slice(-8).toUpperCase();
  const link = `${process.env.BETTER_AUTH_URL ?? ""}/admin/requests/${r.id}`;
  const budget = formatMoney(r.budget, r.budgetCurrency);


  // Deliberately light on personal details; the full request is behind the login.
  const lines = [
    ["Reference", ref],
    ["Project", r.projectName],
    ["Type", r.websiteType.name],
    ["From", r.client.name],
    ["Budget", budget],
  ];

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px">
      <h2 style="margin:0 0 12px">New project request</h2>
      <table style="border-collapse:collapse;width:100%">
        ${lines
          .map(
            ([k, v]) =>
              `<tr><td style="padding:6px 12px 6px 0;color:#666">${escapeHtml(k)}</td><td style="padding:6px 0"><strong>${escapeHtml(v)}</strong></td></tr>`,
          )
          .join("")}
      </table>
      <p style="margin-top:20px"><a href="${escapeHtml(link)}" style="background:#d1a54f;color:#000;padding:10px 16px;border-radius:8px;text-decoration:none;display:inline-block">Open in admin</a></p>
    </div>`;

  const text = `New project request\n${lines.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nOpen: ${link}`;

  await sendEmail({
    to: { email: to },
    subject: `New request: ${r.projectName} (${ref})`,
    html,
    text,
    template: "admin-new-request",
    projectRequestId: r.id,
  });
}




function displayName(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  const cleaned = first
    .replace(/https?:\/\/\S+|www\.\S+/gi, "")
    .replace(/[<>"'`]/g, "")
    .slice(0, 30);
  return cleaned || "there";
}

export async function sendClientConfirmation(projectRequestId: string) {
  const r = await prisma.projectRequest.findUnique({
    where: { id: projectRequestId },
    select: {
      id: true,
      projectName: true,
      client: { select: { name: true, email: true } },
    },
  });
  if (!r) return;

  // Throttle: at most 3 confirmations per address per 24 hours
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recent = await prisma.emailLog.count({
    where: {
      toEmail: r.client.email,
      template: "client-confirmation",
      createdAt: { gte: since },
    },
  });
  if (recent >= 3) {
    console.warn("[email] confirmation throttled for an address");
    return;
  }

  const ref = r.id.slice(-8).toUpperCase();
  const name = displayName(r.client.name);
  const replyTo = process.env.EMAIL_REPLY_TO || "hello@preshdev.com";

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;line-height:1.6;color:#222">
      <h2 style="margin:0 0 12px">We've received your request</h2>
      <p>Hello ${escapeHtml(name)},</p>
      <p>Thank you for sending your project request to Presh Dev. We've received the details for
      <strong>${escapeHtml(r.projectName)}</strong>.</p>
      <p><strong>What happens next</strong></p>
      <ol style="padding-left:20px">
        <li>We review your requirements.</li>
        <li>We prepare a quotation based on the scope of your project.</li>
        <li>We contact you using your preferred contact method.</li>
      </ol>
      <p>Your reference is <strong>${escapeHtml(ref)}</strong>. If you'd like to add anything, just reply to this email.</p>
      <p style="color:#666;font-size:13px;margin-top:24px">Presh Dev</p>
    </div>`;

  const text = [
    `Hello ${name},`,
    "",
    `Thank you for sending your project request to Presh Dev. We've received the details for "${r.projectName}".`,
    "",
    "What happens next:",
    "1. We review your requirements.",
    "2. We prepare a quotation based on the scope of your project.",
    "3. We contact you using your preferred contact method.",
    "",
    `Your reference is ${ref}. If you'd like to add anything, just reply to this email.`,
    "",
    "Presh Dev",
  ].join("\n");

  await sendEmail({
    to: { email: r.client.email, name },
    subject: `We received your project request (${ref})`,
    html,
    text,
    template: "client-confirmation",
    replyTo: { email: replyTo, name: "Presh Dev" },
    projectRequestId: r.id,
  });
}

{/** Sends a quotation email to the client */}
export async function sendQuotationEmail(quotationId: string, link: string): Promise<boolean> {
  const q = await prisma.quotation.findUnique({
    where: { id: quotationId },
    select: {
      quotationNumber: true,
      total: true,
      displayCurrency: true,
      validUntil: true,
      projectRequest: {
        select: { id: true, projectName: true, client: { select: { name: true, email: true } } },
      },
    },
  });
  if (!q) return false;

  const name = displayName(q.projectRequest.client.name);
  const total = formatMoney(q.total, q.displayCurrency);
  const validUntil = q.validUntil ? formatDate(q.validUntil) : null;
  const replyTo = process.env.EMAIL_REPLY_TO || "hello@preshdev.com";

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;line-height:1.6;color:#222">
      <h2 style="margin:0 0 12px">Your quotation is ready</h2>
      <p>Hello ${escapeHtml(name)},</p>
      <p>Here is your quotation <strong>${escapeHtml(q.quotationNumber)}</strong> for
      <strong>${escapeHtml(q.projectRequest.projectName)}</strong>.</p>
      <p>Total: <strong>${escapeHtml(total)}</strong>${validUntil ? `<br>Valid until ${escapeHtml(validUntil)}` : ""}</p>
      <p style="margin:24px 0"><a href="${escapeHtml(link)}" style="background:#d1a54f;color:#000;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">View your quotation</a></p>
      <p>You can review the full breakdown, the payment plan and our terms, then accept or decline online. If you have questions, just reply to this email.</p>
      <p style="color:#666;font-size:13px;margin-top:24px">Presh Dev</p>
    </div>`;

  const text = [
    `Hello ${name},`,
    "",
    `Here is your quotation ${q.quotationNumber} for "${q.projectRequest.projectName}".`,
    `Total: ${total}${validUntil ? ` (valid until ${validUntil})` : ""}`,
    "",
    `View your quotation: ${link}`,
    "",
    "If you have questions, just reply to this email.",
    "",
    "Presh Dev",
  ].join("\n");

  return sendEmail({
    to: { email: q.projectRequest.client.email, name },
    subject: `Your quotation from Presh Dev (${q.quotationNumber})`,
    html,
    text,
    template: "quotation-sent",
    replyTo: { email: replyTo, name: "Presh Dev" },
    projectRequestId: q.projectRequest.id,
  });
}

{/** Sends an alert to the admin when a quotation is accepted or declined */}
export async function sendQuotationDecisionAlert(
  quotationId: string,
  decision: "accepted" | "declined",
) {
  const to = process.env.ADMIN_NOTIFY_EMAIL;
  if (!to) return;

  const q = await prisma.quotation.findUnique({
    where: { id: quotationId },
    select: {
      quotationNumber: true,
      total: true,
      displayCurrency: true,
      acceptedName: true,
      declineReason: true,
      projectRequest: {
        select: { id: true, projectName: true, client: { select: { name: true } } },
      },
    },
  });
  if (!q) return;

  const link = `${process.env.BETTER_AUTH_URL ?? ""}/admin/requests/${q.projectRequest.id}`;
  const lines: [string, string][] = [
    ["Quotation", q.quotationNumber],
    ["Project", q.projectRequest.projectName],
    ["Client", q.projectRequest.client.name],
    ["Total", formatMoney(q.total, q.displayCurrency)],
  ];
  if (decision === "accepted" && q.acceptedName) lines.push(["Accepted by", q.acceptedName]);
  if (decision === "declined" && q.declineReason) lines.push(["Reason", q.declineReason]);

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px">
      <h2 style="margin:0 0 12px">Quotation ${decision}</h2>
      <table style="border-collapse:collapse;width:100%">
        ${lines.map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#666">${escapeHtml(k)}</td><td style="padding:6px 0"><strong>${escapeHtml(v)}</strong></td></tr>`).join("")}
      </table>
      <p style="margin-top:20px"><a href="${escapeHtml(link)}" style="background:#d1a54f;color:#000;padding:10px 16px;border-radius:8px;text-decoration:none;display:inline-block">Open in admin</a></p>
    </div>`;

  await sendEmail({
    to: { email: to },
    subject: `Quotation ${decision}: ${q.quotationNumber}`,
    html,
    text: `Quotation ${decision}\n${lines.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nOpen: ${link}`,
    template: `admin-quotation-${decision}`,
    projectRequestId: q.projectRequest.id,
  });
}

