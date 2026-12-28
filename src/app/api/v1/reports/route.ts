import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["platform_admin", "village_admin", "village_head", "village_secretary", "hamlet_head", "rt_rw"].includes(context.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = await createSupabaseServerClient();
  if (context.role === "platform_admin") {
    const [{ count: villages }, { count: memberships }, { count: requests }] = await Promise.all([
      db.from("villages").select("*", { count: "exact", head: true }),
      db.from("village_memberships").select("*", { count: "exact", head: true }),
      db.from("service_requests").select("*", { count: "exact", head: true }),
    ]);
    return NextResponse.json({ data: [
      { title: "Desa terdaftar", summary: String(villages ?? 0), status: "total" },
      { title: "Keanggotaan aktif", summary: String(memberships ?? 0), status: "total" },
      { title: "Permohonan layanan", summary: String(requests ?? 0), status: "total" },
    ] });
  }
  if (!context.villageId) return NextResponse.json({ data: [] });
  const scoped = (table: "residents" | "service_requests" | "complaints" | "documents") => {
    let query = db.from(table).select("*", { count: "exact", head: true }).eq("village_id", context.villageId!);
    if (context.territoryId && ["hamlet_head", "rt_rw"].includes(context.role)) query = query.eq("territory_id", context.territoryId);
    return query;
  };
  const [{ count: residents }, { count: requests }, { count: complaints }, { count: documents }] = await Promise.all([
    scoped("residents"), scoped("service_requests"), scoped("complaints"), scoped("documents"),
  ]);
  const [{ count: pending }, { count: completed }] = await Promise.all([
    db.from("service_requests").select("*", { count: "exact", head: true }).eq("village_id", context.villageId).in("status", ["submitted", "in_review"]),
    db.from("service_requests").select("*", { count: "exact", head: true }).eq("village_id", context.villageId).eq("status", "completed"),
  ]);
  return NextResponse.json({ data: [
    { title: "Penduduk terdata", summary: String(residents ?? 0), status: "total" },
    { title: "Permohonan layanan", summary: String(requests ?? 0), status: "total" },
    { title: "Perlu tindak lanjut", summary: String(pending ?? 0), status: "pending" },
    { title: "Permohonan selesai", summary: String(completed ?? 0), status: "completed" },
    { title: "Pengaduan", summary: String(complaints ?? 0), status: "total" },
    { title: "Dokumen", summary: String(documents ?? 0), status: "total" },
  ] });
}
