import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  familyNumber: z.string().trim().regex(/^[0-9]{16}$/, "Nomor KK harus terdiri dari 16 digit."),
  headResidentId: z.string().uuid(),
  territoryId: z.string().uuid().nullable().optional(),
  address: z.string().trim().max(500).default(""),
  members: z.array(z.object({ residentId: z.string().uuid(), relationship: z.string().trim().min(2).max(40) })).min(1).max(30),
});

export async function GET() {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin","village_head","village_secretary","operator"].includes(c.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("resident_families")
    .select("id,family_number,head_resident_id,territory_id,address,created_at,resident_family_members(id,resident_id,relationship,is_head,residents(full_name,nik_masked))")
    .eq("village_id", c.villageId).order("family_number").limit(500);
  if (error) return NextResponse.json({ error: "Data keluarga tidak dapat dimuat." }, { status: 400 });
  return NextResponse.json({ data: data ?? [] });
}

export async function POST(request: Request) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin","operator"].includes(c.role)) return NextResponse.json({ error: "Hanya admin desa atau operator yang dapat mengelola KK." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Periksa nomor KK, kepala keluarga, dan anggota keluarga." }, { status: 400 });
  const input = parsed.data;
  if (!input.members.some(member => member.residentId === input.headResidentId)) {
    return NextResponse.json({ error: "Kepala keluarga harus tercantum sebagai anggota keluarga." }, { status: 400 });
  }
  if (new Set(input.members.map(member => member.residentId)).size !== input.members.length) {
    return NextResponse.json({ error: "Anggota keluarga tidak boleh duplikat." }, { status: 400 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Layanan administrasi kependudukan belum dikonfigurasi." }, { status: 503 });
  const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const ids = input.members.map(member => member.residentId);
  const { data: residents, error: residentError } = await admin.from("residents")
    .select("id").eq("village_id", c.villageId).in("id", ids);
  if (residentError || (residents ?? []).length !== ids.length) return NextResponse.json({ error: "Ada anggota yang bukan penduduk desa ini." }, { status: 400 });
  if (input.territoryId) {
    const { data: territory } = await admin.from("territorial_units").select("id").eq("id", input.territoryId).eq("village_id", c.villageId).maybeSingle();
    if (!territory) return NextResponse.json({ error: "Wilayah tidak ditemukan di desa ini." }, { status: 400 });
  }
  const { data: family, error } = await admin.from("resident_families").insert({
    village_id: c.villageId, family_number: input.familyNumber, head_resident_id: input.headResidentId,
    territory_id: input.territoryId ?? null, address: input.address, created_by: c.userId,
  }).select("id").single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Nomor KK sudah terdaftar." : "Data KK gagal disimpan." }, { status: 400 });
  const members = input.members.map(member => ({
    village_id: c.villageId, family_id: family.id, resident_id: member.residentId,
    relationship: member.relationship, is_head: member.residentId === input.headResidentId,
  }));
  const { error: memberError } = await admin.from("resident_family_members").insert(members);
  if (memberError) {
    await admin.from("resident_families").delete().eq("id", family.id).eq("village_id", c.villageId);
    return NextResponse.json({ error: memberError.code === "23505" ? "Salah satu anggota sudah tercatat dalam KK lain." : "Anggota keluarga gagal disimpan." }, { status: 400 });
  }
  const { error: syncError } = await admin.from("residents").update({ family_number: input.familyNumber }).eq("village_id", c.villageId).in("id", ids);\n  if (syncError) {\n    await admin.from("resident_families").delete().eq("id", family.id).eq("village_id", c.villageId);\n    return NextResponse.json({ error: "Nomor KK gagal disinkronkan ke data penduduk." }, { status: 400 });\n  }\n  return NextResponse.json({ data: { id: family.id }, message: "Data KK berhasil disimpan." }, { status: 201 });
}
