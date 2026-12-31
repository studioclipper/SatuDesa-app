import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Akses khusus Superadmin." }, { status: 403 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("news_comments")
    .select("id,article_id,user_id,body,status,created_at")
    .order("created_at", { ascending: false }).limit(300);
  if (error) return NextResponse.json({ error: "Komentar gagal dimuat." }, { status: 400 });
  const userIds = [...new Set((data ?? []).map((comment) => comment.user_id))];
  const articleIds = [...new Set((data ?? []).map((comment) => comment.article_id))];
  const [{ data: profiles }, { data: articles }] = await Promise.all([
    userIds.length ? db.from("profiles").select("id,full_name").in("id", userIds) : Promise.resolve({ data: [] }),
    articleIds.length ? db.from("news_articles").select("id,title,slug").in("id", articleIds) : Promise.resolve({ data: [] }),
  ]);
  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  const articleById = new Map((articles ?? []).map((article) => [article.id, article]));
  return NextResponse.json({ data: (data ?? []).map((comment) => ({
    ...comment, profiles: profileById.get(comment.user_id) ?? null,
    news_articles: articleById.get(comment.article_id) ?? null,
  })) });
}
