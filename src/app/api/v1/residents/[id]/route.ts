import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  familyNumber: z.string().trim().max(30).nullable().optional(),
  gender: z.enum(["male", "female"]).nullable().optional(),
  birthDate: z.string().date().nullable().optional(),
  address: z.string().trim().max(500).nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  territoryId: z.string().uuid().nullable().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin", "operator"].includes(c.role)) return NextResponse.json({ error: "Hanya admin desa atau operator yang dapat mengubah data penduduk." }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) return NextResponse.json({ error: "Data perubahan tidak valid." }, { status: 400 });
  const { id } = await params;
  const input = parsed.data;
  const db = await createSupabaseServerClient();
  if (input.territoryId) {
    const { data: territory } = await db.from("territorial_units").select("id").eq("id", input.territoryId).eq("village_id", c.villageId).maybeSingle();
    if (!territory) return NextResponse.json({ error: "Wilayah tidak ditemukan pada desa ini." }, { status: 400 });
  }
  const update = {
    ...(input.fullName !== undefined ? { full_name: input.fullName } : {}),
    ...(input.familyNumber !== undefined ? { family_number: input.familyNumber } : {}),
    ...(input.gender !== undefined ? { gender: input.gender } : {}),
    ...(input.birthDate !== undefined ? { birth_date: input.birthDate } : {}),
    ...(input.address !== undefined ? { address: input.address } : {}),
    ...(input.phone !== undefined ? { phone: input.phone } : {}),
    ...(input.territoryId !== undefined ? { territory_id: input.territoryId } : {}),
  };
  const { data, error } = await db.from("residents").update(update).eq("id", id).eq("village_id", c.villageId)
    .select("id,nik_masked,full_name,family_number,gender,territory_id,updated_at").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Data penduduk tidak ditemukan atau gagal diperbarui." }, { status: 400 });
  return NextResponse.json({ data });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || c.role !== "village_admin") return NextResponse.json({ error: "Hanya admin desa yang dapat menghapus data penduduk." }, { status: 403 });
  const { id } = await params;
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("residents").delete().eq("id", id).eq("village_id", c.villageId).select("id").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Data penduduk tidak ditemukan atau gagal dihapus." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
