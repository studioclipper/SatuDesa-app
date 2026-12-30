import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({ title: z.string().trim().min(4).max(180), summary: z.string().trim().max(300).optional(), body: z.string().trim().min(10).max(10000), status: z.enum(["draft", "published"]).default("draft") });

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = await createSupabaseServerClient();
  let query = db.from("announcements").select("id,title,summary,body,published_at,status,created_at").order("created_at", { ascending: false }).limit(50);
  if (context.villageId) query = query.eq("village_id", context.villageId);
  if (!["village_admin", "village_secretary"].includes(context.role)) query = query.eq("status", "published");
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Gagal memuat pengumuman." }, { status: 400 });
  return NextResponse.json({ data });
}

export async function POST(req: Request) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!context.villageId || !["village_admin", "village_secretary"].includes(context.role)) return NextResponse.json({ error: "Role Anda tidak dapat membuat pengumuman." }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Periksa judul dan isi pengumuman." }, { status: 400 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("announcements").insert({ village_id: context.villageId, author_id: context.userId, ...parsed.data, published_at: parsed.data.status === "published" ? new Date().toISOString() : null }).select("id").single();
  if (error) return NextResponse.json({ error: "Pengumuman gagal disimpan." }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
