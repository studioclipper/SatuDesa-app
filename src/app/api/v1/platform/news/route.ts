import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const articleSchema = z.object({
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

async function requirePlatformAdmin() {
  const context = await getSessionContext();
  if (!context) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (context.role !== "platform_admin") return { error: NextResponse.json({ error: "Akses khusus Superadmin." }, { status: 403 }) };
  return { context };
}

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ("error" in auth) return auth.error;
  const db = await createSupabaseServerClient();
  const [{ data, error }, { count: commentsCount }] = await Promise.all([
    db.from("news_articles").select("id,title,slug,excerpt,content,cover_image_url,category,tags,status,is_featured,scheduled_at,published_at,views_count,created_at,updated_at").order("created_at", { ascending: false }).limit(200),
    db.from("news_comments").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  if (error) return NextResponse.json({ error: "Gagal memuat berita." }, { status: 400 });
  return NextResponse.json({ data: data ?? [], pendingComments: commentsCount ?? 0 });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ("error" in auth) return auth.error;
  const parsed = articleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Data berita belum valid. Periksa judul, slug, dan isi berita." }, { status: 400 });
  const db = await createSupabaseServerClient();
  const values = parsed.data;
  const status = values.status === "published" ? "published" : values.status;
  const { data, error } = await db.from("news_articles").insert({
    author_id: auth.context.userId,
    title: values.title,
    slug: values.slug,
    excerpt: values.excerpt,
    content: values.content,
    cover_image_url: values.coverImageUrl || null,
    category: values.category,
    tags: values.tags,
    status,
    is_featured: values.isFeatured,
    scheduled_at: values.scheduledAt ?? null,
    published_at: status === "published" ? new Date().toISOString() : null,
  }).select("id,slug").single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Slug berita sudah digunakan." : "Berita gagal disimpan." }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
