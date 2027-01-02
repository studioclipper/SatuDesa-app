import { requireRole } from "@/lib/auth/server";
import { VillageWeatherMonitor } from "@/components/weather/village-weather-monitor";

export const metadata = { title: "Monitoring Cuaca | SatuDesa" };

export default async function VillageWeatherPage() {
  await requireRole(["village_admin", "village_head"]);
  return <VillageWeatherMonitor />;
}
