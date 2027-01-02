import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { encryptNik, hashNik, maskNik } from "@/lib/security/nik";

const createSchema = z.object({
  nik: z.string().trim().regex(/^\d{16}$/, "NIK harus terdiri dari 16 digit."),
  fullName: z.string().trim().min(2).max(160),
  familyNumber: z.string().trim().max(30).optional(),
  gender: z.enum(["male", "female"]).optional(),
  birthDate: z.string().date().optional(),
  address: z.string().trim().max(500).optional(),
  phone: z.string().trim().max(30).optional(),
  territoryId: z.string().uuid().nullable().optional(),
});

export async function GET() {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["platform_admin", "village_admin", "village_head", "village_secretary", "operator", "hamlet_head", "rt_rw"].includes(c.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = await createSupabaseServerClient();
  const editableFields = ["village_admin", "operator"].includes(c.role);
  let q = db.from("residents").select(editableFields ? "id,nik_masked,full_name,family_number,gender,birth_date,address,phone,territory_id,resident_status,updated_at" : "id,nik_masked,full_name,territory_id,updated_at").order("full_name").limit(200);
  if (c.villageId) q = q.eq("village_id", c.villageId);
  if (c.territoryId) q = q.eq("territory_id", c.territoryId);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: "Data penduduk tidak dapat dimuat." }, { status: 400 });
  return NextResponse.json({ data });
}

export async function POST(req: Request) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin", "operator"].includes(c.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Data penduduk tidak valid. Pastikan NIK terdiri dari 16 digit." }, { status: 400 });
  const input = parsed.data;
  const db = await createSupabaseServerClient();
  if (input.territoryId) {
    const { data: territory, error: territoryError } = await db.from("territorial_units").select("id").eq("id", input.territoryId).eq("village_id", c.villageId).maybeSingle();
    if (territoryError || !territory) return NextResponse.json({ error: "Wilayah tidak ditemukan pada desa akun ini." }, { status: 400 });
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return NextResponse.json({ error: "Layanan penyimpanan penduduk belum dikonfigurasi." }, { status: 503 });
  try {
    const adminDb = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data, error } = await adminDb.from("residents").insert({
      village_id: c.villageId, territory_id: input.territoryId ?? null,
      nik_hash: hashNik(input.nik), nik_encrypted: encryptNik(input.nik), nik_masked: maskNik(input.nik),
      full_name: input.fullName, family_number: input.familyNumber || null,
      gender: input.gender || null, birth_date: input.birthDate || null,
      address: input.address || null, phone: input.phone || null,
    }).select("id,nik_masked,full_name,family_number,gender,territory_id,updated_at").single();
    if (error?.code === "23505") return NextResponse.json({ error: "NIK sudah terdaftar di desa ini." }, { status: 409 });
    if (error) return NextResponse.json({ error: "Data penduduk gagal disimpan." }, { status: 400 });
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const missingKey = message.includes("NIK_ENCRYPTION_KEY");
    return NextResponse.json({ error: missingKey ? "Kunci enkripsi NIK belum dikonfigurasi." : "Data penduduk gagal disimpan." }, { status: missingKey ? 503 : 400 });
  }
}
