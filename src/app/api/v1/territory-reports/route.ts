import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  title: z.string().trim().min(4).max(180),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10).max(4000),
});

export async function GET() {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin", "village_head", "village_secretary", "hamlet_head", "rt_rw"].includes(c.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = await createSupabaseServerClient();
  let q = db.from("territory_reports").select("id,territory_id,title,category,description,status,response,created_at,territorial_units(name,code,unit_type)")
    .eq("village_id", c.villageId).order("created_at", { ascending: false }).limit(300);
  if (["hamlet_head", "rt_rw"].includes(c.role) && c.territoryId) q = q.eq("territory_id", c.territoryId);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: "Laporan wilayah tidak dapat dimuat." }, { status: 400 });
  return NextResponse.json({ data: data ?? [] });
}

export async function POST(req: Request) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !c.territoryId || !["hamlet_head", "rt_rw"].includes(c.role)) return NextResponse.json({ error: "Hanya petugas wilayah dengan wilayah aktif yang dapat membuat laporan." }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Judul, kategori, dan deskripsi laporan wajib diisi." }, { status: 400 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("territory_reports").insert({
    village_id: c.villageId, territory_id: c.territoryId, created_by: c.userId, ...parsed.data,
  }).select("id,title,category,status,created_at").single();
  if (error) return NextResponse.json({ error: "Laporan wilayah gagal dikirim." }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
