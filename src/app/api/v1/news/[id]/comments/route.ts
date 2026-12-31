import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({ body: z.string().trim().min(2).max(2000), parentId: z.string().uuid().nullable().optional() });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("news_comments")
    .select("id,article_id,user_id,parent_id,body,status,created_at")
    .eq("article_id", id).eq("status", "approved").order("created_at", { ascending: true }).limit(200);
  if (error) return NextResponse.json({ error: "Komentar gagal dimuat." }, { status: 400 });
  return NextResponse.json({ data: data ?? [] });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Silakan masuk untuk berkomentar." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Komentar harus berisi 2 sampai 2.000 karakter." }, { status: 400 });
  const { id } = await params;
  const db = await createSupabaseServerClient();
  const { data: recent } = await db.from("news_comments").select("id").eq("user_id", context.userId)
    .gte("created_at", new Date(Date.now() - 60_000).toISOString()).limit(1);
  if (recent?.length) return NextResponse.json({ error: "Tunggu sebentar sebelum mengirim komentar berikutnya." }, { status: 429 });
  const { data, error } = await db.from("news_comments").insert({
    article_id: id, user_id: context.userId, parent_id: parsed.data.parentId ?? null,
    body: parsed.data.body, status: "pending",
  }).select("id").single();
  if (error) return NextResponse.json({ error: "Komentar gagal dikirim. Pastikan berita masih tersedia." }, { status: 400 });
  return NextResponse.json({ data, message: "Komentar terkirim dan menunggu moderasi." }, { status: 201 });
}
