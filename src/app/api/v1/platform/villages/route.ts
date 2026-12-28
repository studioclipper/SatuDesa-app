import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  name: z.string().trim().min(2).max(160),
  code: z.string().trim().min(2).max(30),
  provinceName: z.string().trim().max(120).optional(),
  regencyName: z.string().trim().max(120).optional(),
  districtName: z.string().trim().max(120).optional(),
  address: z.string().trim().max(500).optional(),
});

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("villages")
    .select("id,code,name,province_name,regency_name,district_name,address,is_active,created_at")
    .order("name").limit(300);
  if (error) return NextResponse.json({ error: "Daftar desa tidak dapat dimuat." }, { status: 400 });
  return NextResponse.json({ data: data ?? [] });
}

export async function POST(request: Request) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Nama dan kode desa wajib diisi dengan benar." }, { status: 400 });
  const input = parsed.data;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return NextResponse.json({ error: "Pengelolaan desa belum dikonfigurasi." }, { status: 503 });
  const adminDb = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await adminDb.from("villages").insert({
    name: input.name, code: input.code, province_name: input.provinceName || null,
    regency_name: input.regencyName || null, district_name: input.districtName || null,
    address: input.address || null,
  }).select("id,code,name,province_name,regency_name,district_name,address,is_active,created_at").single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Kode desa sudah digunakan." : "Desa gagal disimpan." }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
