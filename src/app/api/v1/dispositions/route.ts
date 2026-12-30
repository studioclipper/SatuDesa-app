import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  requestId: z.string().uuid(),
  assignedEmail: z.string().trim().email().max(254),
  instruction: z.string().trim().min(5).max(2000),
  dueDate: z.string().date().nullable().optional(),
});

export async function GET() {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin", "village_head", "village_secretary", "operator"].includes(c.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = await createSupabaseServerClient();
  let q = db.from("request_dispositions")
    .select("id,request_id,assigned_to,instruction,status,due_date,created_at,service_requests(subject,service_type,status)")
    .eq("village_id", c.villageId).order("created_at", { ascending: false }).limit(300);
  if (c.role === "operator") q = q.eq("assigned_to", c.userId);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: "Daftar disposisi tidak dapat dimuat." }, { status: 400 });
  return NextResponse.json({ data: data ?? [] });
}

export async function POST(req: Request) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin", "village_secretary"].includes(c.role)) return NextResponse.json({ error: "Hanya admin atau sekretaris desa yang dapat membuat disposisi." }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Permohonan, instruksi, atau penugasan tidak valid." }, { status: 400 });
  const db = await createSupabaseServerClient();
  const { data: request } = await db.from("service_requests").select("id").eq("id", parsed.data.requestId).eq("village_id", c.villageId).maybeSingle();
  if (!request) return NextResponse.json({ error: "Permohonan tidak ditemukan di desa ini." }, { status: 404 });
  let assignedTo: string | null = null;
  if (parsed.data.assignedEmail) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) return NextResponse.json({ error: "Pencarian petugas belum dikonfigurasi." }, { status: 503 });
    const adminDb = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const email = parsed.data.assignedEmail.toLowerCase();
    let user: { id: string; email?: string } | undefined;
    for (let page = 1; page <= 10 && !user; page += 1) {
      const { data: users, error } = await adminDb.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return NextResponse.json({ error: "Daftar akun petugas tidak dapat diperiksa." }, { status: 502 });
      user = users.users.find((item) => item.email?.toLowerCase() === email);
      if (users.users.length < 1000) break;
    }
    if (!user) return NextResponse.json({ error: "Akun petugas tidak ditemukan." }, { status: 404 });
    const { data: member } = await adminDb.from("village_memberships").select("id")
      .eq("village_id", c.villageId).eq("user_id", user.id).eq("is_active", true).in("role", ["operator", "village_secretary", "village_admin", "hamlet_head", "rt_rw"]).maybeSingle();
    if (!member) return NextResponse.json({ error: "Petugas bukan anggota aktif desa ini." }, { status: 400 });
    assignedTo = user.id;
  }
  const { data, error } = await db.from("request_dispositions").insert({
    village_id: c.villageId, request_id: parsed.data.requestId,
    assigned_to: assignedTo, instruction: parsed.data.instruction,
    due_date: parsed.data.dueDate ?? null, created_by: c.userId,
  }).select("id,request_id,assigned_to,instruction,status,due_date,created_at").single();
  if (error) return NextResponse.json({ error: "Disposisi gagal disimpan." }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
