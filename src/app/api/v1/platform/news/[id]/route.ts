import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  title: z.string().trim().min(5).max(180),
  slug: z.string().trim().min(3).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  excerpt: z.string().trim().max(400).default(""),
  content: z.string().trim().min(20).max(50000),
  coverImageUrl: z.string().trim().url().or(z.literal("")).optional(),
  category: z.string().trim().min(2).max(60).default("Umum"),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  status: z.enum(["draft", "scheduled", "published", "archived"]),
  isFeatured: z.boolean().default(false),
  scheduledAt: z.string().datetime().nullable().optional(),
});

async function authorized() {
  const context = await getSessionContext();
  if (!context) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (context.role !== "platform_admin") return { error: NextResponse.json({ error: "Akses khusus Superadmin." }, { status: 403 }) };
  return { context };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorized();
  if ("error" in auth) return auth.error;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Data berita belum valid." }, { status: 400 });
  const { id } = await params;
  const values = parsed.data;
  const db = await createSupabaseServerClient();
  const { error } = await db.from("news_articles").update({
    title: values.title, slug: values.slug, excerpt: values.excerpt, content: values.content,
    cover_image_url: values.coverImageUrl || null, category: values.category, tags: values.tags,
    status: values.status, is_featured: values.isFeatured, scheduled_at: values.scheduledAt ?? null,
    published_at: values.status === "published" ? new Date().toISOString() : null,
  }).eq("id", id);
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Slug berita sudah digunakan." : "Berita gagal diperbarui." }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorized();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const db = await createSupabaseServerClient();
  const { error } = await db.from("news_articles").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Berita gagal dihapus." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
