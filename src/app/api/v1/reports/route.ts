import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function validDate(value: string | null, fallback: string) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

export async function GET(request: Request) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["platform_admin", "village_admin", "village_head", "village_secretary", "hamlet_head", "rt_rw"].includes(c.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const today = new Date().toISOString().slice(0, 10);
  const defaultFrom = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
  const from = validDate(url.searchParams.get("from"), defaultFrom);
  const to = validDate(url.searchParams.get("to"), today);
  if (from > to) return NextResponse.json({ error: "Tanggal awal tidak boleh melewati tanggal akhir." }, { status: 400 });
  const db = await createSupabaseServerClient();

  if (c.role === "platform_admin") {
    const [{ count: villages }, { count: memberships }, { count: requests }] = await Promise.all([
      db.from("villages").select("*", { count: "exact", head: true }),
      db.from("village_memberships").select("*", { count: "exact", head: true }).eq("is_active", true),
      db.from("service_requests").select("*", { count: "exact", head: true }).gte("created_at", from).lte("created_at", to + "T23:59:59.999Z"),
    ]);
    const data = [
      { title: "Desa terdaftar", summary: String(villages ?? 0), status: "total" },
      { title: "Keanggotaan aktif", summary: String(memberships ?? 0), status: "total" },
      { title: "Permohonan dalam periode", summary: String(requests ?? 0), status: "total" },
    ];
    if (url.searchParams.get("format") === "csv") {
      return new Response("Metrik,Nilai\n" + data.map((row) => row.title + "," + row.summary).join("\n"), {
        headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="laporan-platform.csv"' },
      });
    }
    return NextResponse.json({ data, trend: [], from, to });
  }

  if (!c.villageId) return NextResponse.json({ data: [], trend: [], from, to });
  const end = to + "T23:59:59.999Z";
  let requestsQuery = db.from("service_requests").select("created_at,status,territory_id").eq("village_id", c.villageId).gte("created_at", from).lte("created_at", end).limit(5000);
  let complaintsQuery = db.from("complaints").select("created_at,status,territory_id").eq("village_id", c.villageId).gte("created_at", from).lte("created_at", end).limit(5000);
  let residentsQuery = db.from("residents").select("created_at,territory_id").eq("village_id", c.villageId).gte("created_at", from).lte("created_at", end).limit(5000);
  if (c.territoryId && ["hamlet_head", "rt_rw"].includes(c.role)) {
    requestsQuery = requestsQuery.eq("territory_id", c.territoryId);
    complaintsQuery = complaintsQuery.eq("territory_id", c.territoryId);
    residentsQuery = residentsQuery.eq("territory_id", c.territoryId);
  }
  const [requestsResult, complaintsResult, residentsResult, totalResidents, totalRequests, pendingRequests, resolvedComplaints] = await Promise.all([
    requestsQuery, complaintsQuery, residentsQuery,
    db.from("residents").select("*", { count: "exact", head: true }).eq("village_id", c.villageId),
    db.from("service_requests").select("*", { count: "exact", head: true }).eq("village_id", c.villageId),
    db.from("service_requests").select("*", { count: "exact", head: true }).eq("village_id", c.villageId).in("status", ["submitted", "in_review", "needs_revision"]),
    db.from("complaints").select("*", { count: "exact", head: true }).eq("village_id", c.villageId).eq("status", "resolved"),
  ]);
  if (requestsResult.error || complaintsResult.error || residentsResult.error) {
    return NextResponse.json({ error: "Data laporan tidak dapat dimuat." }, { status: 400 });
  }

  const days = new Map<string, { date: string; requests: number; complaints: number; residents: number }>();
  const ensure = (date: string) => {
    if (!days.has(date)) days.set(date, { date, requests: 0, complaints: 0, residents: 0 });
    return days.get(date)!;
  };
  for (const row of requestsResult.data ?? []) ensure(String(row.created_at).slice(0, 10)).requests += 1;
  for (const row of complaintsResult.data ?? []) ensure(String(row.created_at).slice(0, 10)).complaints += 1;
  for (const row of residentsResult.data ?? []) ensure(String(row.created_at).slice(0, 10)).residents += 1;
  const trend = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  const data = [
    { title: "Total penduduk", summary: String(totalResidents.count ?? 0), status: "total" },
    { title: "Total permohonan", summary: String(totalRequests.count ?? 0), status: "total" },
    { title: "Permohonan perlu tindak lanjut", summary: String(pendingRequests.count ?? 0), status: "pending" },
    { title: "Pengaduan selesai", summary: String(resolvedComplaints.count ?? 0), status: "completed" },
    { title: "Permohonan pada periode", summary: String(requestsResult.data?.length ?? 0), status: "total" },
    { title: "Pengaduan pada periode", summary: String(complaintsResult.data?.length ?? 0), status: "total" },
    { title: "Penduduk baru pada periode", summary: String(residentsResult.data?.length ?? 0), status: "total" },
  ];
  if (url.searchParams.get("format") === "csv") {
    const rows = ["Tanggal,Permohonan,Pengaduan,Penduduk baru", ...trend.map((row) => [row.date,row.requests,row.complaints,row.residents].join(","))];
    return new Response(rows.join("\n"), {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="laporan-satudesa.csv"' },
    });
  }
  return NextResponse.json({ data, trend, from, to });
}
