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

const updateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(160).optional(),
  code: z.string().trim().min(2).max(30).optional(),
  provinceName: z.string().trim().max(120).nullable().optional(),
  regencyName: z.string().trim().max(120).nullable().optional(),
  districtName: z.string().trim().max(120).nullable().optional(),
  address: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Perubahan data desa tidak valid." }, { status: 400 });
  const { id, ...input } = parsed.data;
  const update = {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.code !== undefined ? { code: input.code } : {}),
    ...(input.provinceName !== undefined ? { province_name: input.provinceName } : {}),
    ...(input.regencyName !== undefined ? { regency_name: input.regencyName } : {}),
    ...(input.districtName !== undefined ? { district_name: input.districtName } : {}),
    ...(input.address !== undefined ? { address: input.address } : {}),
    ...(input.isActive !== undefined ? { is_active: input.isActive } : {}),
  };
  if (Object.keys(update).length === 0) return NextResponse.json({ error: "Tidak ada perubahan yang dikirim." }, { status: 400 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("villages").update(update).eq("id", id)
    .select("id,code,name,is_active").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Desa tidak ditemukan atau gagal diperbarui." }, { status: 400 });
  return NextResponse.json({ data });
}
