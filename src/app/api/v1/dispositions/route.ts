import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  requestId: z.string().uuid(),
  assignedTo: z.string().uuid().nullable().optional(),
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
  if (parsed.data.assignedTo) {
    const { data: member } = await db.from("village_memberships").select("id")
      .eq("village_id", c.villageId).eq("user_id", parsed.data.assignedTo).eq("is_active", true).maybeSingle();
    if (!member) return NextResponse.json({ error: "Petugas bukan anggota aktif desa ini." }, { status: 400 });
  }
  const { data, error } = await db.from("request_dispositions").insert({
    village_id: c.villageId, request_id: parsed.data.requestId,
    assigned_to: parsed.data.assignedTo ?? null, instruction: parsed.data.instruction,
    due_date: parsed.data.dueDate ?? null, created_by: c.userId,
  }).select("id,request_id,assigned_to,instruction,status,due_date,created_at").single();
  if (error) return NextResponse.json({ error: "Disposisi gagal disimpan." }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
