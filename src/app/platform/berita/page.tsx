import { requireRole } from "@/lib/auth/server";
import { NewsManager } from "@/components/platform/news-manager";

export const metadata = { title: "Manajemen Berita" };
export default async function PlatformNewsPage() {
  await requireRole(["platform_admin"]);
  return <NewsManager />;
}
