import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { encryptNik, hashNik, maskNik } from "@/lib/security/nik";

export const runtime = "nodejs";
const rowSchema = z.object({
  nik: z.string().trim().regex(/^\d{16}$/),
  fullName: z.string().trim().min(2).max(160),
  familyNumber: z.string().trim().max(30).optional().default(""),
  gender: z.enum(["male", "female"]).optional(),
  birthDate: z.string().date().optional(),
  address: z.string().trim().max(500).optional().default(""),
  phone: z.string().trim().max(30).optional().default(""),
  territoryId: z.string().uuid().nullable().optional(),
});
const schema = z.object({ rows: z.array(rowSchema).min(1).max(500) });

export async function POST(request: Request) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!context.villageId || !["village_admin", "operator"].includes(context.role)) {
    return NextResponse.json({ error: "Role Anda tidak dapat mengimpor data penduduk." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Format impor tidak valid. Periksa NIK 16 digit dan nama setiap baris." }, { status: 400 });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return NextResponse.json({ error: "Layanan impor belum dikonfigurasi." }, { status: 503 });
  try { hashNik("0000000000000000"); } catch { return NextResponse.json({ error: "Kunci enkripsi NIK belum dikonfigurasi atau formatnya tidak valid." }, { status: 503 }); }

  const db = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const territoryIds = [...new Set(parsed.data.rows.map(row => row.territoryId).filter((id): id is string => Boolean(id)))];
  if (territoryIds.length) {
    const { data: validTerritories, error: territoryError } = await db.from("territorial_units").select("id").eq("village_id", context.villageId).in("id", territoryIds);
    if (territoryError || (validTerritories ?? []).length !== territoryIds.length) return NextResponse.json({ error: "File berisi wilayah yang bukan milik desa akun ini." }, { status: 400 });
  }

  const hashes = parsed.data.rows.map(row => hashNik(row.nik));
  const { data: existing, error: lookupError } = await db.from("residents")
    .select("nik_hash").eq("village_id", context.villageId).in("nik_hash", [...new Set(hashes)]);
  if (lookupError) return NextResponse.json({ error: "Pemeriksaan NIK ganda gagal." }, { status: 400 });
  const known = new Set((existing ?? []).map(row => row.nik_hash));
  const seen = new Set<string>();
  const candidates = [];
  let duplicates = 0;
  for (const row of parsed.data.rows) {
    const hash = hashNik(row.nik);
    if (known.has(hash) || seen.has(hash)) { duplicates += 1; continue; }
    seen.add(hash);
    candidates.push({
      village_id: context.villageId, territory_id: row.territoryId ?? null,
      nik_hash: hash, nik_encrypted: encryptNik(row.nik), nik_masked: maskNik(row.nik),
      full_name: row.fullName, family_number: row.familyNumber || null,
      gender: row.gender || null, birth_date: row.birthDate || null,
      address: row.address || null, phone: row.phone || null,
    });
  }
  if (!candidates.length) return NextResponse.json({ imported: 0, duplicates, skipped: 0, message: "Semua NIK sudah terdaftar." });
  const { data, error } = await db.from("residents").insert(candidates).select("id");
  if (error) return NextResponse.json({ error: "Impor gagal disimpan. Periksa wilayah dan data wajib." }, { status: 400 });
  return NextResponse.json({ imported: data?.length ?? candidates.length, duplicates, skipped: parsed.data.rows.length - candidates.length - duplicates });
}
