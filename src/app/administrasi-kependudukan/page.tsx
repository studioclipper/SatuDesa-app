import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/server";
import { PopulationAdministration } from "@/components/portal/population-administration";

export default async function PopulationAdministrationPage() {
  const context = await requireSession();
  if (!["village_admin","village_head","village_secretary","operator"].includes(context.role)) redirect("/dashboard");
  return <PopulationAdministration context={context} />;
}
