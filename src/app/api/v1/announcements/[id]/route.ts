import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  title: z.string().trim().min(4).max(180),
  summary: z.string().trim().max(300).optional(),
  body: z.string().trim().min(10).max(10000),
  status: z.enum(["draft", "published", "archived"]),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["village_admin", "village_secretary"].includes(context.role)) {
    return NextResponse.json({ error: "Role Anda tidak dapat mengelola pengumuman." }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Periksa judul, ringkasan, dan isi pengumuman." }, { status: 400 });
  const { id } = await params;
  const db = await createSupabaseServerClient();
  let query = db.from("announcements").select("id").eq("id", id);
  if (context.villageId) query = query.eq("village_id", context.villageId);
  const { data: existing } = await query.maybeSingle();
  if (!existing) return NextResponse.json({ error: "Pengumuman tidak ditemukan." }, { status: 404 });
  const { error } = await db.from("announcements").update({
    ...parsed.data,
    published_at: parsed.data.status === "published" ? new Date().toISOString() : null,
  }).eq("id", id);
  if (error) return NextResponse.json({ error: "Gagal memperbarui pengumuman." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
