import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/admin-auth";
import { formatDateTime } from "@/lib/admin/format";
import StatusBadge from "@/component/admin/StatusBadge";

export default async function AdminHome() {
  await requireAdmin();

  // The names on the left must be in the same order as the queries on the right
  const [newCount, reviewCount, quoteCount, toVerify, latest] = await Promise.all([
    prisma.projectRequest.count({ where: { status: "SUBMITTED" } }),
    prisma.projectRequest.count({ where: { status: "UNDER_REVIEW" } }),
    prisma.projectRequest.count({ where: { status: "QUOTE_PENDING" } }),
    prisma.payment.count({ where: { status: "AWAITING_VERIFICATION" } }),
    prisma.projectRequest.findMany({
      where: { status: { not: "DRAFT" } },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        projectName: true,
        status: true,
        createdAt: true,
        client: { select: { name: true } },
      },
    }),
  ]);

  const cards = [
    { label: "New requests", count: newCount, href: "/admin/requests?status=SUBMITTED" },
    { label: "Under review", count: reviewCount, href: "/admin/requests?status=UNDER_REVIEW" },
    { label: "Quote pending", count: quoteCount, href: "/admin/requests?status=QUOTE_PENDING" },
    { label: "Payments to verify", count: toVerify, href: "/admin/payments" },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold text-text-primary">Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="rounded-2xl border border-border bg-surface p-6 transition hover:border-accent/60"
          >
            <p className="text-3xl font-semibold text-text-primary">{c.count}</p>
            <p className="mt-1 text-sm text-text-muted">{c.label}</p>
          </Link>
        ))}
      </div>

      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-text-primary">Latest requests</h2>
        {latest.length === 0 ? (
          <p className="text-sm text-text-muted">Nothing yet.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {latest.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <Link
                    href={`/admin/requests/${r.id}`}
                    className="truncate font-medium text-text-primary hover:text-accent"
                  >
                    {r.projectName}
                  </Link>
                  <p className="text-xs text-text-muted">
                    {r.client.name} · {formatDateTime(r.createdAt)}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}