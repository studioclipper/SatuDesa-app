import { requireSession } from "@/lib/auth/server";
import { ServiceCenter } from "@/components/portal/service-center";

export default async function ServiceCenterPage() {
  const context = await requireSession();
  return <ServiceCenter context={context} />;
}
