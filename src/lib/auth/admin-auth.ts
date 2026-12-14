import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/prisma";

async function loadAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      isActive: true,
      roles: { select: { role: { select: { name: true } } } },
    },
  });

  if (!user || !user.isActive) return null;
  if (!user.roles.some((r) => r.role.name === "ADMIN")) return null;

  return user;
}

// For pages and layouts: redirects to the login page
export async function requireAdmin() {
  const admin = await loadAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

// For API routes: returns null, so you answer 401 yourself
export async function getAdminOrNull() {
  return loadAdmin();
}