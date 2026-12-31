import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = await createSupabaseServerClient();
  const { data: memberships, error } = await db.from("village_memberships")
    .select("id,user_id,village_id,role,is_active,created_at,villages(name,code)")
    .order("created_at", { ascending: false }).limit(300);
  if (error) return NextResponse.json({ error: "Keanggotaan tidak dapat dimuat." }, { status: 400 });
  const userIds = [...new Set((memberships ?? []).map((item) => item.user_id))];
  const { data: profiles } = userIds.length
    ? await db.from("profiles").select("id,full_name").in("id", userIds)
    : { data: [] };
  const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]));
  const data = (memberships ?? []).map((item) => {
    const village = item.villages as unknown as { name?: string; code?: string } | { name?: string; code?: string }[] | null;
    return {
      id: item.id, user_id: item.user_id, village_id: item.village_id, role: item.role,
      is_active: item.is_active, status: item.is_active ? "active" : "inactive", created_at: item.created_at,
      full_name: names.get(item.user_id) ?? "Pengguna",
      village_name: Array.isArray(village) ? village[0]?.name : village?.name,
      village_code: Array.isArray(village) ? village[0]?.code : village?.code,
    };
  });
  return NextResponse.json({ data });
}

const createSchema = z.object({
  email: z.string().trim().email().max(254),
  villageCode: z.string().trim().min(2).max(30),
  role: z.enum(["village_admin", "village_head", "village_secretary", "operator", "hamlet_head", "rt_rw", "citizen"]),
});

export async function POST(request: Request) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Masukkan email, kode desa, dan peran yang valid." }, { status: 400 });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return NextResponse.json({ error: "Pengelolaan akun belum dikonfigurasi." }, { status: 503 });
  const adminDb = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const email = parsed.data.email.toLowerCase();
  let user: { id: string; email?: string } | undefined;
  for (let page = 1; page <= 10 && !user; page += 1) {
    const { data: users, error: usersError } = await adminDb.auth.admin.listUsers({ page, perPage: 1000 });
    if (usersError) return NextResponse.json({ error: "Daftar akun tidak dapat diperiksa." }, { status: 502 });
    user = users.users.find((item) => item.email?.toLowerCase() === email);
    if (users.users.length < 1000) break;
  }
  if (!user) return NextResponse.json({ error: "Akun dengan email tersebut belum terdaftar." }, { status: 404 });
  const db = await createSupabaseServerClient();
  const { data: village, error: villageError } = await db.from("villages").select("id").eq("code", parsed.data.villageCode).maybeSingle();
  if (villageError || !village) return NextResponse.json({ error: "Kode desa tidak ditemukan." }, { status: 404 });
  const { data, error } = await db.from("village_memberships").insert({
    user_id: user.id, village_id: village.id, role: parsed.data.role, is_active: true,
  }).select("id,user_id,village_id,role,is_active,created_at").single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Pengguna sudah memiliki peran ini di desa tersebut." : "Akses pengguna gagal ditambahkan." }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}

const updateSchema = z.object({ isActive: z.boolean().optional(), role: z.enum(["village_admin", "village_head", "village_secretary", "operator", "hamlet_head", "rt_rw", "citizen"]).optional() }).refine((value) => value.isActive !== undefined || value.role !== undefined);

export async function PATCH(request: Request) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await request.json().catch(() => null) as { id?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  const parsed = updateSchema.safeParse(body);
  if (!id || !parsed.success) return NextResponse.json({ error: "ID akses atau status tidak valid." }, { status: 400 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("village_memberships")
    .update({ ...(parsed.data.isActive !== undefined ? { is_active: parsed.data.isActive } : {}), ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}) }).eq("id", id)
    .select("id,is_active").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Status akses gagal diperbarui." }, { status: 400 });
  return NextResponse.json({ data });
}
