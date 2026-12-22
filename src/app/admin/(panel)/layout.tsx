import { requireAdmin } from "@/lib/auth/admin-auth";
import SignOutButton from "./SignOutButton";
import Link from "next/link";
import { prisma } from "@/lib/prisma";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();

  const toVerify = await prisma.payment.count({ where: { status: "AWAITING_VERIFICATION" } });

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b border-border px-6 py-4">
       <nav className="flex items-center gap-6">
      <Link href="/admin" className="font-semibold text-text-primary">Presh Dev Admin</Link>
      <Link href="/admin/requests" className="text-sm text-text-muted hover:text-accent">Requests</Link>
      <Link href="/admin/pricing" className="text-sm text-text-muted hover:text-accent">Pricing</Link>
      <Link href="/admin/payments" className="text-sm text-text-muted hover:text-accent">
      Payments
      {toVerify > 0 && (
        <span className="ml-1 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-background">{toVerify}</span>
      )}
</Link>
<Link href="/admin/settings" className="text-sm text-text-muted hover:text-accent">Settings</Link>
   </nav>
        <div className="flex items-center gap-4">
          <span className="text-sm text-text-muted">{admin.email}</span>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-6">{children}</main>
    </div>
  );
}