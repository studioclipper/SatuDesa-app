import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  unitType: z.enum(["dusun", "rw", "rt"]),
  code: z.string().trim().min(1).max(20),
  name: z.string().trim().min(2).max(120),
  parentId: z.string().uuid().nullable().optional(),
});

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["platform_admin", "village_admin", "village_head", "village_secretary", "operator", "hamlet_head", "rt_rw"].includes(context.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = await createSupabaseServerClient();
  let query = db.from("territorial_units").select("id,unit_type,code,name,parent_id,created_at").order("unit_type").order("code").limit(300);
  if (context.villageId) query = query.eq("village_id", context.villageId);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Wilayah tidak dapat dimuat." }, { status: 400 });
  return NextResponse.json({ data: data ?? [] });
}

export async function POST(request: Request) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "village_admin" || !context.villageId) {
    return NextResponse.json({ error: "Hanya admin desa yang dapat mengelola wilayah." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Periksa jenis, kode, nama, dan induk wilayah." }, { status: 400 });
  const input = parsed.data;
  const db = await createSupabaseServerClient();
  if (input.parentId) {
    const { data: parent } = await db.from("territorial_units").select("id,unit_type").eq("id", input.parentId).eq("village_id", context.villageId).maybeSingle();
    const validParent = parent && ((input.unitType === "rw" && parent.unit_type === "dusun") || (input.unitType === "rt" && parent.unit_type === "rw"));
    if (!validParent) return NextResponse.json({ error: "Wilayah induk tidak sesuai atau tidak ditemukan." }, { status: 400 });
  }
  if (input.unitType === "dusun" && input.parentId) return NextResponse.json({ error: "Dusun tidak memerlukan wilayah induk." }, { status: 400 });
  if (input.unitType !== "dusun" && !input.parentId) return NextResponse.json({ error: "Pilih wilayah induk untuk RT/RW." }, { status: 400 });
  const { data, error } = await db.from("territorial_units").insert({
    village_id: context.villageId,
    unit_type: input.unitType,
    code: input.code,
    name: input.name,
    parent_id: input.parentId ?? null,
  }).select("id,unit_type,code,name,parent_id,created_at").single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Kode wilayah sudah digunakan." : "Wilayah gagal disimpan." }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
