import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const updateSchema = z.object({ id: z.string().uuid().optional(), markAllRead: z.boolean().optional() });

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("user_notifications")
    .select("id,title,message,resource_type,resource_id,is_read,created_at")
    .eq("recipient_id", context.userId).order("created_at", { ascending: false }).limit(50);
  if (error) return NextResponse.json({ error: "Notifikasi tidak dapat dimuat." }, { status: 400 });
  return NextResponse.json({ data, unreadCount: (data ?? []).filter(item => !item.is_read).length });
}

export async function PATCH(request: Request) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || (!parsed.data.id && parsed.data.markAllRead !== true)) return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  const db = await createSupabaseServerClient();
  let query = db.from("user_notifications").update({ is_read: true }).eq("recipient_id", context.userId);
  if (parsed.data.id) query = query.eq("id", parsed.data.id);
  const { error } = await query;
  if (error) return NextResponse.json({ error: "Notifikasi gagal diperbarui." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
