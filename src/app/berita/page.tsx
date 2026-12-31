import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ArrowLeft, ArrowUpRight, Newspaper } from "lucide-react";

export const metadata = { title: "Berita SatuDesa", description: "Informasi dan kabar terbaru seputar pemerintahan serta transformasi desa Indonesia." };
export default async function NewsIndexPage() {
  const db = await createSupabaseServerClient();
  await db.rpc("publish_scheduled_news");
  const { data } = await db.from("news_articles").select("id,title,slug,excerpt,cover_image_url,category,published_at,is_featured")
    .eq("status","published").lte("published_at",new Date().toISOString()).order("is_featured",{ascending:false}).order("published_at",{ascending:false}).limit(30);
  return <main className="min-h-screen bg-[#f7f8f4] text-[#18382e]">
    <header className="border-b border-[#e2e9e1] bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5"><Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#15583e]"><ArrowLeft size={16}/> Beranda SatuDesa</Link><span className="text-xs font-semibold text-[#668071]">Pusat Informasi</span></div></header>
    <div className="mx-auto max-w-6xl px-5 py-12"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#a17a2f]">Wawasan dan kabar</p><h1 className="mt-3 text-4xl font-bold tracking-tight">Berita SatuDesa</h1><p className="mt-3 max-w-2xl text-sm leading-7 text-[#6d8072]">Informasi resmi, program, dan perkembangan transformasi digital desa.</p>
      {!data?.length?<div className="mt-12 rounded-2xl border border-dashed border-[#cbd9ce] bg-white p-12 text-center"><Newspaper className="mx-auto text-[#799080]"/><b className="mt-3 block">Belum ada berita diterbitkan</b><p className="mt-1 text-sm text-slate-500">Berita terbaru akan tampil di halaman ini.</p></div>:<div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.map(article=><Link key={article.id} href={"/berita/"+article.slug} className="group overflow-hidden rounded-2xl border border-[#e1e9e2] bg-white transition hover:-translate-y-1 hover:shadow-xl hover:shadow-[#1b5035]/10">{article.cover_image_url?<img src={article.cover_image_url} alt="" className="h-52 w-full object-cover"/>:<div className="flex h-52 items-center justify-center bg-[#eaf2e9] text-[#316448]"><Newspaper size={34}/></div>}<div className="p-5"><span className="text-[10px] font-bold uppercase tracking-wider text-[#9b762b]">{article.category}</span><h2 className="mt-2 text-lg font-bold leading-snug group-hover:text-[#176448]">{article.title}</h2><p className="mt-2 line-clamp-3 text-sm leading-6 text-[#748378]">{article.excerpt}</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#176448]">Baca berita <ArrowUpRight size={14}/></span></div></Link>)}</div>}
    </div>
  </main>;
}
