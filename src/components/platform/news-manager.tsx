"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarClock, CheckCircle2, Eye, MessageCircle, Newspaper, Pencil, Pin, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { Card } from "@/components/ui/card";

type Article = { id: string; title: string; slug: string; excerpt: string; content?: string; cover_image_url: string | null; category: string; tags: string[]; status: "draft"|"scheduled"|"published"|"archived"; is_featured: boolean; scheduled_at: string | null; published_at: string | null; views_count: number; created_at: string };
type Comment = { id: string; article_id: string; body: string; status: string; created_at: string; profiles?: { full_name?: string } | null; news_articles?: { title?: string; slug?: string } | null };
const emptyForm = { title: "", slug: "", excerpt: "", content: "", coverImageUrl: "", category: "Pemerintahan Desa", tags: "", status: "draft" as Article["status"], isFeatured: false, scheduledAt: "" };
const categories = ["Nasional", "Pemerintahan Desa", "Teknologi Desa", "Program Desa", "Pengumuman", "Edukasi", "Kegiatan"];

function slugify(value: string) { return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function statusLabel(status: string) { return ({ published: "Terbit", draft: "Draft", scheduled: "Terjadwal", archived: "Arsip" } as Record<string,string>)[status] ?? status; }

export function NewsManager() {
  const [articles,setArticles] = useState<Article[]>([]);
  const [comments,setComments] = useState<Comment[]>([]);
  const [pending,setPending] = useState(0);
  const [loading,setLoading] = useState(true);
  const [tab,setTab] = useState<"articles"|"comments">("articles");
  const [search,setSearch] = useState("");
  const [filter,setFilter] = useState("all");
  const [editing,setEditing] = useState<Article|null>(null);
  const [editorOpen,setEditorOpen] = useState(false);
  const [form,setForm] = useState(emptyForm);
  const [saving,setSaving] = useState(false);
  const [uploading,setUploading] = useState(false);
  const [notice,setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [articleResponse,commentResponse] = await Promise.all([fetch("/api/v1/platform/news"),fetch("/api/v1/platform/news/comments")]);
      const articleData = await articleResponse.json();
      const commentData = await commentResponse.json();
      if (!articleResponse.ok) throw new Error(articleData.error ?? "Berita gagal dimuat.");
      setArticles(articleData.data ?? []);
      setPending(articleData.pendingComments ?? 0);
      setComments(commentResponse.ok ? commentData.data ?? [] : []);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Terjadi kesalahan."); }
    finally { setLoading(false); }
  },[]);
  useEffect(() => { void Promise.resolve().then(load); },[load]);

  const visibleArticles = useMemo(() => articles.filter(a => (filter === "all" || a.status === filter) && (a.title+" "+a.category+" "+a.slug).toLowerCase().includes(search.toLowerCase())),[articles,filter,search]);
  const visibleComments = comments.filter(c => (filter === "all" || c.status === filter) && (c.body+" "+(c.profiles?.full_name ?? "")).toLowerCase().includes(search.toLowerCase()));
  function startEdit(article?: Article) {
    setEditing(article ?? null);
    setEditorOpen(true);
    setForm(article ? { title: article.title, slug: article.slug, excerpt: article.excerpt, content: article.content ?? "", coverImageUrl: article.cover_image_url ?? "", category: article.category, tags: (article.tags ?? []).join(", "), status: article.status, isFeatured: article.is_featured, scheduledAt: article.scheduled_at ? article.scheduled_at.slice(0,16) : "" } : emptyForm);
    setNotice("");
  }
  async function uploadCover(file?: File) {
    if (!file) return;
    if (!["image/jpeg","image/png","image/webp","image/avif"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setNotice("Gunakan gambar JPG, PNG, WebP, atau AVIF maksimal 5 MB.");
      return;
    }
    setUploading(true); setNotice("");
    try {
      const db = createSupabaseBrowserClient();
      const path = Date.now()+"-"+file.name.replace(/[^a-zA-Z0-9._-]/g,"-");
      const { error } = await db.storage.from("news-media").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
      if (error) throw error;
      const { data } = db.storage.from("news-media").getPublicUrl(path);
      setForm(current=>({...current,coverImageUrl:data.publicUrl}));
      setNotice("Gambar utama berhasil diunggah.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Gambar gagal diunggah."); }
    finally { setUploading(false); }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setNotice("");
    const payload = { ...form, slug: form.slug || slugify(form.title), tags: form.tags.split(",").map(v=>v.trim()).filter(Boolean), scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null };
    try {
      const response = await fetch(editing ? "/api/v1/platform/news/"+editing.id : "/api/v1/platform/news",{method: editing ? "PATCH" : "POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Berita gagal disimpan.");
      setNotice(editing ? "Berita berhasil diperbarui." : "Berita berhasil dibuat.");
      setEditing(null); setEditorOpen(false); setForm(emptyForm); await load();
    } catch(error) { setNotice(error instanceof Error ? error.message : "Gagal menyimpan berita."); }
    finally { setSaving(false); }
  }
  async function moderate(id: string,status: "approved"|"hidden"|"rejected") {
    const response = await fetch("/api/v1/platform/news/comments/"+id,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({status})});
    const data = await response.json().catch(()=>({}));
    setNotice(response.ok ? "Moderasi komentar diperbarui." : data.error ?? "Moderasi gagal.");
    if(response.ok) await load();
  }
  async function remove(article: Article) {
    if (!window.confirm("Hapus berita ini beserta komentar terkait?")) return;
    const response = await fetch("/api/v1/platform/news/"+article.id,{method:"DELETE"});
    const data = await response.json().catch(()=>({}));
    setNotice(response.ok ? "Berita dihapus." : data.error ?? "Berita gagal dihapus.");
    if(response.ok) await load();
  }

  return <div className="min-h-screen bg-[#f4f8f5] text-[#17382c]">
    <header className="sticky top-0 z-20 border-b border-[#dfe9e2] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-7">
        <div className="flex items-center gap-3"><Link href="/platform" className="rounded-xl border border-[#dce8e1] p-2 hover:bg-[#eff6f1]" aria-label="Kembali ke dashboard"><ArrowLeft size={18}/></Link><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#64806e]">Pusat publikasi SatuDesa</p><h1 className="text-xl font-bold tracking-tight">Manajemen Berita</h1></div></div>
        <Button onClick={()=>startEdit()} className="rounded-xl bg-[#15583e] text-white hover:bg-[#0e4731]"><Plus size={16}/> Tulis berita</Button>
      </div>
    </header>
    <main className="mx-auto max-w-7xl px-4 py-7 sm:px-7">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[{label:"Total artikel",value:articles.length,icon:Newspaper},{label:"Sudah terbit",value:articles.filter(a=>a.status==="published").length,icon:CheckCircle2},{label:"Terjadwal",value:articles.filter(a=>a.status==="scheduled").length,icon:CalendarClock},{label:"Komentar menunggu",value:pending,icon:MessageCircle}].map(({label,value,icon:Icon})=><Card key={label} className="rounded-2xl border border-[#e1ebe4] bg-white p-5 shadow-sm"><div className="flex items-center justify-between text-xs text-[#6e8275]"><span>{label}</span><Icon size={18}/></div><b className="mt-3 block text-3xl tracking-tight">{value}</b></Card>)}
      </div>
      {notice && <p role="status" className="mt-5 rounded-xl border border-[#d9e9dc] bg-white p-3 text-sm">{notice}</p>}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><div className="flex gap-2"><Button variant={tab==="articles"?"default":"outline"} onClick={()=>{setTab("articles");setFilter("all");}}><Newspaper size={15}/> Artikel</Button><Button variant={tab==="comments"?"default":"outline"} onClick={()=>{setTab("comments");setFilter("all");}}><MessageCircle size={15}/> Komentar {pending>0&&<span className="ml-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] text-rose-700">{pending}</span>}</Button></div><div className="flex flex-wrap gap-2"><label className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari berita atau komentar" className="h-10 rounded-xl border border-[#dce8e1] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#57916d]"/></label><select value={filter} onChange={e=>setFilter(e.target.value)} className="h-10 rounded-xl border border-[#dce8e1] bg-white px-3 text-sm"><option value="all">Semua status</option>{(tab==="articles"?["draft","scheduled","published","archived"]:["pending","approved","hidden","rejected"]).map(v=><option key={v} value={v}>{statusLabel(v)}</option>)}</select></div></div>
      {tab==="articles" ? <section className="mt-4 overflow-hidden rounded-2xl border border-[#e1ebe4] bg-white"><div className="flex items-center justify-between border-b border-[#e8eee9] p-4"><b className="text-sm">Daftar berita</b><span className="text-xs text-slate-500">{visibleArticles.length} artikel</span></div>{loading?<div className="space-y-3 p-5"><div className="h-16 animate-pulse rounded-xl bg-slate-100"/><div className="h-16 animate-pulse rounded-xl bg-slate-100"/><div className="h-16 animate-pulse rounded-xl bg-slate-100"/></div>:visibleArticles.length===0?<div className="p-12 text-center"><Newspaper className="mx-auto text-slate-400"/><b className="mt-3 block text-sm">Belum ada berita</b><p className="mt-1 text-xs text-slate-500">Mulai dengan menulis artikel pertama SatuDesa.</p></div>:<div className="divide-y divide-[#edf1ed]">{visibleArticles.map(article=><div key={article.id} className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#edf5ef] px-2 py-1 text-[10px] font-semibold text-[#246344]">{article.category}</span><span className="text-[10px] text-slate-500">{statusLabel(article.status)}</span>{article.is_featured&&<span className="inline-flex items-center gap-1 text-[10px] text-amber-700"><Pin size={11}/> Unggulan</span>}</div><b className="mt-2 block text-sm">{article.title}</b><p className="mt-1 line-clamp-2 text-xs text-slate-500">{article.excerpt}</p><small className="mt-2 block text-[10px] text-slate-400">{article.views_count} pembaca · {new Date(article.created_at).toLocaleDateString("id-ID")}</small></div><div className="flex items-center gap-2"><Link href={"/berita/"+article.slug} target="_blank" className="rounded-lg border border-[#dce8e1] p-2 text-slate-600 hover:bg-slate-50" aria-label="Pratinjau berita"><Eye size={15}/></Link><button onClick={()=>startEdit(article)} className="rounded-lg border border-[#dce8e1] p-2 hover:bg-slate-50" aria-label="Edit berita"><Pencil size={15}/></button><button onClick={()=>remove(article)} className="rounded-lg border border-rose-200 p-2 text-rose-700 hover:bg-rose-50" aria-label="Hapus berita"><Trash2 size={15}/></button></div></div>)}</div>}</section> : <section className="mt-4 overflow-hidden rounded-2xl border border-[#e1ebe4] bg-white"><div className="border-b border-[#e8eee9] p-4"><b className="text-sm">Moderasi komentar</b><p className="mt-1 text-xs text-slate-500">Komentar baru masuk antrean sebelum tampil ke publik.</p></div>{loading?<div className="p-8 text-sm text-slate-500">Memuat komentar...</div>:visibleComments.length===0?<div className="p-10 text-center text-sm text-slate-500">Tidak ada komentar pada status ini.</div>:<div className="divide-y divide-[#edf1ed]">{visibleComments.map(comment=><div key={comment.id} className="p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><b className="text-xs">{comment.profiles?.full_name??"Pengguna SatuDesa"}</b><span className="text-[10px] text-slate-400">{statusLabel(comment.status)} · {new Date(comment.created_at).toLocaleString("id-ID")}</span></div><p className="mt-2 text-sm leading-6 text-slate-700">{comment.body}</p><p className="mt-2 text-[10px] text-slate-500">Artikel: {comment.news_articles?.title??"Berita"}</p><div className="mt-3 flex flex-wrap gap-2">{comment.status!=="approved"&&<Button size="sm" onClick={()=>moderate(comment.id,"approved")}><CheckCircle2 size={13}/> Setujui</Button>}{comment.status!=="hidden"&&<Button size="sm" variant="outline" onClick={()=>moderate(comment.id,"hidden")}>Sembunyikan</Button>}{comment.status!=="rejected"&&<Button size="sm" variant="outline" onClick={()=>moderate(comment.id,"rejected")}>Tolak</Button>}</div></div>)}</div>}</section>}
      {editorOpen && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/45 p-3 backdrop-blur-sm"><form onSubmit={save} className="my-6 w-full max-w-3xl rounded-2xl border border-[#dfe9e2] bg-white p-5 shadow-2xl sm:p-7"><div className="flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-widest text-[#63806e]">Editor konten</p><h2 className="mt-1 text-lg font-bold">{editing?"Edit berita":"Tulis berita baru"}</h2></div><button type="button" onClick={()=>{setEditing(null);setEditorOpen(false);setForm(emptyForm);}} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Tutup editor"><X size={18}/></button></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><label className="sm:col-span-2 text-xs font-semibold">Judul berita<input required minLength={5} value={form.title} onChange={e=>setForm({...form,title:e.target.value,slug:form.slug||slugify(e.target.value)})} className="mt-1.5 h-11 w-full rounded-xl border border-[#dce8e1] px-3 text-sm font-normal" placeholder="Masukkan judul berita"/></label><label className="text-xs font-semibold">Slug URL<input required value={form.slug} onChange={e=>setForm({...form,slug:slugify(e.target.value)})} className="mt-1.5 h-11 w-full rounded-xl border border-[#dce8e1] px-3 text-sm font-normal"/></label><label className="text-xs font-semibold">Kategori<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})} className="mt-1.5 h-11 w-full rounded-xl border border-[#dce8e1] px-3 text-sm font-normal">{categories.map(c=><option key={c}>{c}</option>)}</select></label><label className="sm:col-span-2 text-xs font-semibold">Ringkasan<input value={form.excerpt} onChange={e=>setForm({...form,excerpt:e.target.value})} maxLength={400} className="mt-1.5 h-11 w-full rounded-xl border border-[#dce8e1] px-3 text-sm font-normal" placeholder="Ringkasan singkat berita"/></label><label className="sm:col-span-2 text-xs font-semibold">Unggah gambar utama<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={uploading} onChange={event=>void uploadCover(event.target.files?.[0])} className="mt-1.5 block w-full rounded-xl border border-[#dce8e1] p-2 text-xs font-normal"/><span className="mt-1 block text-[10px] font-normal text-slate-500">{uploading?"Mengunggah gambar...":"JPG, PNG, WebP, atau AVIF · Maksimal 5 MB"}</span></label><label className="sm:col-span-2 text-xs font-semibold">URL gambar utama<input type="url" value={form.coverImageUrl} onChange={e=>setForm({...form,coverImageUrl:e.target.value})} className="mt-1.5 h-11 w-full rounded-xl border border-[#dce8e1] px-3 text-sm font-normal" placeholder="https://..."/></label><label className="sm:col-span-2 text-xs font-semibold">Isi berita<textarea required minLength={20} rows={10} value={form.content} onChange={e=>setForm({...form,content:e.target.value})} className="mt-1.5 w-full rounded-xl border border-[#dce8e1] p-3 text-sm font-normal leading-6" placeholder="Tulis isi berita secara lengkap..."/></label><label className="text-xs font-semibold">Tag (pisahkan koma)<input value={form.tags} onChange={e=>setForm({...form,tags:e.target.value})} className="mt-1.5 h-11 w-full rounded-xl border border-[#dce8e1] px-3 text-sm font-normal"/></label><label className="text-xs font-semibold">Status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value as Article["status"]})} className="mt-1.5 h-11 w-full rounded-xl border border-[#dce8e1] px-3 text-sm font-normal"><option value="draft">Draft</option><option value="published">Terbit sekarang</option><option value="scheduled">Terjadwal</option><option value="archived">Arsip</option></select></label>{form.status==="scheduled"&&<label className="text-xs font-semibold">Waktu terbit<input type="datetime-local" required value={form.scheduledAt} onChange={e=>setForm({...form,scheduledAt:e.target.value})} className="mt-1.5 h-11 w-full rounded-xl border border-[#dce8e1] px-3 text-sm font-normal"/></label>}<label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={form.isFeatured} onChange={e=>setForm({...form,isFeatured:e.target.checked})} className="size-4"/> Jadikan berita unggulan</label></div><div className="mt-6 flex justify-end gap-2"><Button type="button" variant="outline" onClick={()=>{setEditing(null);setEditorOpen(false);setForm(emptyForm);}}>Batal</Button><Button type="submit" disabled={saving||uploading}>{saving?"Menyimpan...":editing?"Simpan perubahan":"Terbitkan / simpan"}</Button></div></form></div>}
    </main>
  </div>;
}
