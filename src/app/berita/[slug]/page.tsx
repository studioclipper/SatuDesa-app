import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NewsComments } from "@/components/news/news-comments";
import { ArrowLeft, CalendarDays, Eye, Newspaper } from "lucide-react";

export async function generateMetadata({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params; const db=await createSupabaseServerClient(); await db.rpc("publish_scheduled_news");
  const {data}=await db.from("news_articles").select("title,excerpt").eq("slug",slug).eq("status","published").maybeSingle();
  return {title:data?.title??"Berita tidak ditemukan",description:data?.excerpt??"Berita SatuDesa"};
}
export default async function NewsDetailPage({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params; const db=await createSupabaseServerClient(); await db.rpc("publish_scheduled_news");
  const {data:article}=await db.from("news_articles").select("id,title,slug,excerpt,content,cover_image_url,category,published_at,views_count").eq("slug",slug).eq("status","published").lte("published_at",new Date().toISOString()).maybeSingle();
  if(!article) notFound();
  return <main className="min-h-screen bg-[#f7f8f4] text-[#18382e]"><header className="border-b border-[#e2e9e1] bg-white"><div className="mx-auto max-w-4xl px-5 py-5"><Link href="/berita" className="inline-flex items-center gap-2 text-sm font-semibold text-[#15583e]"><ArrowLeft size={16}/> Semua berita</Link></div></header><article className="mx-auto max-w-4xl px-5 py-10"><span className="text-xs font-bold uppercase tracking-[.18em] text-[#9b762b]">{article.category}</span><h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">{article.title}</h1><p className="mt-5 text-lg leading-8 text-[#607568]">{article.excerpt}</p><div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-[#77877a]"><span className="inline-flex items-center gap-2"><CalendarDays size={14}/>{article.published_at?new Date(article.published_at).toLocaleDateString("id-ID",{dateStyle:"long"}):""}</span><span className="inline-flex items-center gap-2"><Eye size={14}/>{article.views_count} pembaca</span></div>{article.cover_image_url?<img src={article.cover_image_url} alt={article.title} className="mt-8 max-h-[520px] w-full rounded-2xl object-cover"/>:<div className="mt-8 flex h-64 items-center justify-center rounded-2xl bg-[#eaf2e9] text-[#316448]"><Newspaper size={40}/></div>}<div className="prose prose-lg mt-9 max-w-none whitespace-pre-wrap leading-8 text-[#334b3d]">{article.content}</div><div className="mt-12 border-t border-[#dfe8df] pt-8"><NewsComments articleId={article.id}/></div></article></main>;
}
