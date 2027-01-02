import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";

const schema = z.object({
  headResidentId: z.string().uuid(),
  address: z.string().trim().max(500).default(""),
  members: z.array(z.object({ residentId: z.string().uuid(), relationship: z.string().trim().min(2).max(40) })).min(1).max(30),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin","operator"].includes(c.role)) return NextResponse.json({ error: "Hanya admin desa atau operator yang dapat mengubah susunan KK." }, { status: 403 });
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Susunan anggota KK tidak valid." }, { status: 400 });
  const input = parsed.data;
  const ids = input.members.map(m => m.residentId);
  if (new Set(ids).size !== ids.length || !ids.includes(input.headResidentId)) return NextResponse.json({ error: "Anggota tidak boleh duplikat dan kepala keluarga wajib menjadi anggota." }, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Layanan KK belum dikonfigurasi." }, { status: 503 });
  const db = createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
  const { data: family } = await db.from("resident_families").select("id,family_number").eq("id",id).eq("village_id",c.villageId).maybeSingle();
  if (!family) return NextResponse.json({ error: "Kartu keluarga tidak ditemukan." }, { status: 404 });
  const { data: residents, error: residentsError } = await db.from("residents").select("id").eq("village_id",c.villageId).in("id",ids);
  if (residentsError || (residents ?? []).length !== ids.length) return NextResponse.json({ error: "Ada anggota yang bukan penduduk desa ini." }, { status: 400 });
  const { data: current, error: currentError } = await db.from("resident_family_members").select("resident_id").eq("family_id",id).eq("village_id",c.villageId);
  if (currentError) return NextResponse.json({ error: "Susunan anggota lama tidak dapat dibaca." }, { status: 400 });
  const currentIds = (current ?? []).map(x=>x.resident_id as string);
  const added = ids.filter(x=>!currentIds.includes(x));
  if (added.length) {
    const { data: already } = await db.from("resident_family_members").select("resident_id").in("resident_id",added);
    if ((already ?? []).length) return NextResponse.json({ error: "Ada penduduk yang sudah tercatat pada KK lain." }, { status: 409 });
  }
  const { error: familyError } = await db.from("resident_families").update({head_resident_id:input.headResidentId,address:input.address}).eq("id",id).eq("village_id",c.villageId);
  if (familyError) return NextResponse.json({ error: "Data KK gagal diperbarui." }, { status: 400 });
  const removed = currentIds.filter(x=>!ids.includes(x));
  if (removed.length) {
    const { error } = await db.from("resident_family_members").delete().eq("family_id",id).eq("village_id",c.villageId).in("resident_id",removed);
    if (error) return NextResponse.json({ error: "Anggota lama gagal dikeluarkan dari KK." }, { status: 400 });
    await db.from("residents").update({family_number:null}).eq("village_id",c.villageId).in("id",removed);
  }
  const rows = input.members.map(m=>({village_id:c.villageId,family_id:id,resident_id:m.residentId,relationship:m.relationship,is_head:m.residentId===input.headResidentId}));
  const { error: upsertError } = await db.from("resident_family_members").upsert(rows,{onConflict:"family_id,resident_id"});
  if (upsertError) return NextResponse.json({ error: "Susunan anggota gagal disimpan." }, { status: 400 });
  const { error: syncError } = await db.from("residents").update({family_number:family.family_number}).eq("village_id",c.villageId).in("id",ids);
  if (syncError) return NextResponse.json({ error: "Nomor KK gagal disinkronkan." }, { status: 400 });
  return NextResponse.json({ message: "Susunan anggota KK berhasil diperbarui." });
}
