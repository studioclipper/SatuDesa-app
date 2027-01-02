"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CloudSun, Save, ShieldCheck } from "lucide-react";

export function VillageWeatherMonitor() {
  const [adm4, setAdm4] = useState("");
  const [villageId, setVillageId] = useState<string | null>(null);
  const [villageName, setVillageName] = useState("");
  const [weather, setWeather] = useState<Record<string, unknown> | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    fetch("/api/v1/village/weather-settings").then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Gagal membaca pengaturan.");
      setAdm4(data.adm4 ?? "");
      setVillageId(data.villageId ?? null);
      setVillageName(data.villageName ?? "Desa");
      if (data.villageId) {
        setWeatherLoading(true);
        fetch(`/api/v1/public/weather?villageId=${encodeURIComponent(data.villageId)}`).then(async result => {
          const payload = await result.json();
          if (result.ok) setWeather(payload);
        }).catch(() => {}).finally(() => setWeatherLoading(false));
      }
    }).catch(error => setNotice(error instanceof Error ? error.message : "Gagal memuat pengaturan.")).finally(() => setLoading(false));
  }, []);
  async function save() {
    setSaving(true); setNotice("");
    try {
      const response = await fetch("/api/v1/village/weather-settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adm4 }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Gagal menyimpan kode wilayah.");
      setNotice("Kode wilayah BMKG berhasil disimpan.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Terjadi kesalahan."); }
    finally { setSaving(false); }
  }
  return <main className="min-h-screen bg-[#f4f7f5] px-4 py-8 text-[#173b2d] sm:px-6">
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-[#326348]"><ArrowLeft size={16}/> Kembali ke dashboard</Link>
      <header className="rounded-[26px] bg-[#123f32] p-6 text-white sm:p-8"><div className="flex items-center gap-3"><span className="flex size-12 items-center justify-center rounded-2xl bg-white/10"><CloudSun size={25}/></span><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#b8d5c2]">Monitoring wilayah</p><h1 className="text-2xl font-bold sm:text-3xl">Cuaca & BMKG</h1></div></div><p className="mt-4 max-w-2xl text-sm leading-6 text-[#d0e2d5]">Atur kode administrasi BMKG (ADM4) desa agar prakiraan cuaca dapat ditampilkan kepada masyarakat tanpa login.</p></header>
      <section className="rounded-[24px] border border-[#e3ebe4] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 text-[#39805a]" size={20}/><div><h2 className="font-bold">Pemetaan wilayah BMKG</h2><p className="mt-1 text-xs leading-5 text-[#78897d]">Kode ADM4 terdiri dari 13 digit dan mengidentifikasi desa/kelurahan. Gunakan kode resmi dari referensi administrasi BMKG; jangan gunakan kode kecamatan.</p></div></div>
        <label htmlFor="adm4" className="mt-5 block text-xs font-bold text-[#385d46]">Kode ADM4 BMKG</label>
        <input id="adm4" value={adm4} onChange={event => setAdm4(event.target.value.replace(/\D/g,"").slice(0,13))} inputMode="numeric" maxLength={13} placeholder="Contoh: 33xxxxxxxxxxx" disabled={loading} className="mt-2 h-12 w-full rounded-xl border border-[#dce7de] px-4 text-sm tracking-widest outline-none focus:border-[#6da17d] focus:ring-4 focus:ring-[#e8f2e9]"/>
        <p className="mt-2 text-[11px] text-[#849288]">{adm4.length}/13 digit · Kosongkan untuk menghapus pemetaan.</p>
        <button onClick={save} disabled={loading || saving || (adm4.length !== 0 && adm4.length !== 13)} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#176448] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#104d37] disabled:opacity-50"><Save size={15}/>{saving ? "Menyimpan…" : "Simpan kode wilayah"}</button>
        {notice && <p role="status" className="mt-4 rounded-xl bg-[#eff6ef] px-3 py-3 text-xs text-[#285b3c]">{notice}</p>}
      </section>
      <section className="rounded-[24px] border border-[#e3ebe4] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-wider text-[#8a9a8d]">Monitoring wilayah</p><h2 className="mt-1 font-bold">{villageName || "Cuaca desa"}</h2></div><CloudSun className="text-[#39805a]" size={26}/></div>
        {weatherLoading ? <p className="mt-4 text-xs text-[#78897d]">Mengambil data cuaca…</p> : weather ? <div className="mt-4 rounded-xl bg-[#f0f6f1] p-4"><p className="text-xs font-semibold text-[#286246]">Data cuaca tersedia</p><pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap break-words text-[11px] text-[#526b59]">{JSON.stringify(weather.data, null, 2)}</pre><Link href="/cuaca" className="mt-3 inline-flex text-xs font-bold text-[#286246]">Lihat tampilan publik →</Link></div> : <p className="mt-4 text-xs text-[#78897d]">{villageId ? "Data cuaca belum tersedia. Periksa kode ADM4 dan aktivasi layanan BMKG." : "Memuat informasi wilayah…"}</p>}
      </section>
      <section className="rounded-[24px] border border-[#e3ebe4] bg-white p-5 sm:p-6"><h2 className="font-bold">Pratinjau informasi publik</h2><p className="mt-1 text-xs text-[#78897d]">Setelah kode ADM4 disimpan, masyarakat dapat memilih desa pada portal cuaca.</p><Link href="/cuaca" className="mt-4 inline-flex rounded-xl border border-[#d6e5d9] px-4 py-2.5 text-xs font-bold text-[#286246] hover:bg-[#f3f8f3]">Buka portal cuaca publik</Link></section>
    </div>
  </main>;
}
