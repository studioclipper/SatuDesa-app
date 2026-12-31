import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const category = url.searchParams.get("category");
  const db = await createSupabaseServerClient();
  await db.rpc("publish_scheduled_news");
  let query = db.from("news_articles")
    .select("id,title,slug,excerpt,cover_image_url,category,tags,is_featured,published_at,views_count")
    .eq("status", "published").lte("published_at", new Date().toISOString())
    .order("is_featured", { ascending: false }).order("published_at", { ascending: false }).limit(30);
  if (category) query = query.eq("category", category);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Berita belum dapat dimuat." }, { status: 400 });
  return NextResponse.json({ data: data ?? [] });
}
