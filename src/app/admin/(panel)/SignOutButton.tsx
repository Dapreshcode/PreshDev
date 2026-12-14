"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/auth-client";

export default function SignOutButton() {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={async () => {
        await authClient.signOut();
        router.replace("/admin/login");
        router.refresh();
      }}
      className="rounded-lg border border-border px-3 py-1.5 text-sm text-text-primary transition hover:border-accent hover:text-accent"
    >
      Sign out
    </button>
  );
}