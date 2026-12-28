import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  unitType: z.enum(["dusun", "rw", "rt"]).optional(),
  code: z.string().trim().min(1).max(20).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  parentId: z.string().uuid().nullable().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || c.role !== "village_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) return NextResponse.json({ error: "Data wilayah tidak valid." }, { status: 400 });
  const { id } = await params;
  const input = parsed.data;
  const db = await createSupabaseServerClient();
  if (input.parentId) {
    const { data: parent } = await db.from("territorial_units").select("id,unit_type").eq("id", input.parentId).eq("village_id", c.villageId).maybeSingle();
    const targetType = input.unitType;
    if (!parent || (targetType === "rw" && parent.unit_type !== "dusun") || (targetType === "rt" && parent.unit_type !== "rw")) {
      return NextResponse.json({ error: "Wilayah induk tidak sesuai." }, { status: 400 });
    }
  }
  const update = {
    ...(input.unitType ? { unit_type: input.unitType } : {}),
    ...(input.code ? { code: input.code } : {}),
    ...(input.name ? { name: input.name } : {}),
    ...(input.parentId !== undefined ? { parent_id: input.parentId } : {}),
  };
  const { data, error } = await db.from("territorial_units").update(update).eq("id", id).eq("village_id", c.villageId)
    .select("id,unit_type,code,name,parent_id").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Wilayah tidak ditemukan atau gagal diperbarui." }, { status: 400 });
  return NextResponse.json({ data });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || c.role !== "village_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("territorial_units").delete().eq("id", id).eq("village_id", c.villageId).select("id").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Wilayah tidak ditemukan atau gagal dihapus. Pastikan tidak ada data yang masih bergantung." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
