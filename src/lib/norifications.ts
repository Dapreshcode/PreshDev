import { prisma } from "@/lib/prisma";
import { escapeHtml, sendEmail } from "@/lib/email";
import { formatMoney } from "@/lib/admin/format";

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