import { requireRole } from "@/lib/auth/server";
import { ApipediaSettings } from "@/components/platform/apipedia-settings";

export default async function ApipediaIntegrationPage() {
  await requireRole(["platform_admin"]);
  return <ApipediaSettings />;
}
