import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import type { ProjectRequestStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/admin-auth";
import { formatDateTime, formatMoney } from "@/lib/admin/format";
import StatusBadge, { STATUS_LABELS } from "@/component/admin/StatusBadge";

const PAGE_SIZE = 20;

type SearchParams = Promise<{ q?: string; status?: string; page?: string }>;

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();

  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const status =
    sp.status && sp.status in STATUS_LABELS
      ? (sp.status as ProjectRequestStatus)
      : undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const where: Prisma.ProjectRequestWhereInput = {
    // Pre-launch test submissions were saved as DRAFT; hide them unless asked for
    status: status ?? { not: "DRAFT" },
    ...(q
      ? {
          OR: [
            { projectName: { contains: q, mode: "insensitive" } },
            { businessName: { contains: q, mode: "insensitive" } },
            { client: { name: { contains: q, mode: "insensitive" } } },
            { client: { email: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [total, requests] = await Promise.all([
    prisma.projectRequest.count({ where }),
    prisma.projectRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        projectName: true,
        projectOwnerType: true,
        otherWebsiteType: true,
        status: true,
        budget: true,
        budgetCurrency: true,
        createdAt: true,
        client: { select: { name: true, email: true } },
        websiteType: { select: { name: true, slug: true } },
        _count: { select: { files: true } },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `/admin/requests${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Project requests</h1>
        <p className="mt-1 text-sm text-text-muted">
          {total} {total === 1 ? "request" : "requests"}
        </p>
      </div>

      <form method="get" className="flex flex-wrap gap-3">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search project, business, client or email"
          className="min-w-[240px] flex-1 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm text-text-primary outline-none focus:border-accent"
        />
        <select
          name="status"
          defaultValue={status ?? ""}
          className="rounded-xl border border-border bg-surface px-4 py-2.5 text-sm text-text-primary outline-none focus:border-accent"
        >
          <option value="">All (except drafts)</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-background transition hover:opacity-90"
        >
          Filter
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wide text-text-muted">
            <tr>
              <th className="px-4 py-3">Project</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Budget</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Submitted</th>
            </tr>
          </thead>
          <tbody>
            {requests.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-text-muted">
                  No requests found.
                </td>
              </tr>
            )}
            {requests.map((r) => (
              <tr key={r.id} className="border-b border-border/60 last:border-0 hover:bg-accent/5">
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/requests/${r.id}`}
                    className="font-medium text-text-primary hover:text-accent"
                  >
                    {r.projectName}
                  </Link>
                  {r._count.files > 0 && (
                    <span className="ml-2 text-xs text-text-muted">
                      {r._count.files} file{r._count.files > 1 ? "s" : ""}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="text-text-primary">{r.client.name}</div>
                  <div className="text-xs text-text-muted">{r.client.email}</div>
                </td>
                <td className="px-4 py-3 text-text-muted">
                  {r.websiteType.slug === "other" || r.otherWebsiteType
                    ? r.otherWebsiteType || r.websiteType.name
                    : r.websiteType.name}
                </td>
                <td className="px-4 py-3 text-text-muted">
                  {formatMoney(r.budget, r.budgetCurrency)}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={r.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-text-muted">
                  {formatDateTime(r.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-text-muted">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-3">
            {page > 1 && (
              <Link href={pageHref(page - 1)} className="hover:text-accent">
                ← Previous
              </Link>
            )}
            {page < totalPages && (
              <Link href={pageHref(page + 1)} className="hover:text-accent">
                Next →
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}