import { notFound, redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/server";
import { roleHomes, roles } from "@/lib/auth/roles";
import { PortalWorkspace } from "@/components/portal/portal-workspace";
import { CitizenPortal } from "@/components/portal/citizen-portal";

export default async function Portal({ params }: { params: Promise<{ portal: string }> }) {
  const { portal } = await params;
  const context = await requireSession();
  if (portal === "dashboard") redirect(roleHomes[context.role]);
  const role = roles.find(item => item !== "platform_admin" && roleHomes[item].slice(1) === portal);
  if (!role || role !== context.role) return notFound();
  if (context.role === "citizen") return <CitizenPortal context={context} />;
  return <PortalWorkspace context={context} />;
}
