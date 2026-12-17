export const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft (before launch)",
  SUBMITTED: "New",
  UNDER_REVIEW: "Under review",
  QUOTE_PENDING: "Quote pending",
  QUOTED: "Quoted",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  CONVERTED: "Converted to project",
};

const STYLES: Record<string, string> = {
  DRAFT: "bg-border/40 text-text-muted",
  SUBMITTED: "bg-blue-500/10 text-blue-400",
  UNDER_REVIEW: "bg-amber-500/10 text-amber-400",
  QUOTE_PENDING: "bg-purple-500/10 text-purple-400",
  QUOTED: "bg-cyan-500/10 text-cyan-400",
  ACCEPTED: "bg-green-500/10 text-green-400",
  REJECTED: "bg-red-500/10 text-red-400",
  CONVERTED: "bg-green-500/10 text-green-400",
};

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
        STYLES[status] ?? "bg-border/40 text-text-muted"
      }`}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}