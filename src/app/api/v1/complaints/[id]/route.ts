import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  status: z.enum(["in_review", "resolved", "rejected"]),
  response: z.string().trim().max(2000).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["village_admin", "village_secretary"].includes(context.role)) {
    return NextResponse.json({ error: "Role Anda tidak memiliki kewenangan menangani pengaduan." }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Status atau tanggapan tidak valid." }, { status: 400 });
  const { id } = await params;
  const db = await createSupabaseServerClient();
  let query = db.from("complaints").select("id,status").eq("id", id);
  if (context.villageId) query = query.eq("village_id", context.villageId);
  const { data: complaint } = await query.maybeSingle();
  if (!complaint) return NextResponse.json({ error: "Pengaduan tidak ditemukan." }, { status: 404 });
  const { error } = await db.from("complaints").update({
    status: parsed.data.status,
    response: parsed.data.response || null,
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) return NextResponse.json({ error: "Gagal memperbarui pengaduan." }, { status: 400 });
  return NextResponse.json({ ok: true, status: parsed.data.status });
}
