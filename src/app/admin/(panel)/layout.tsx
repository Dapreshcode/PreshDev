import { requireAdmin } from "@/lib/auth/admin-auth";
import SignOutButton from "./SignOutButton";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b border-border px-6 py-4">
        <span className="font-semibold text-text-primary">Presh Dev Admin</span>
        <div className="flex items-center gap-4">
          <span className="text-sm text-text-muted">{admin.email}</span>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-6">{children}</main>
    </div>
  );
}