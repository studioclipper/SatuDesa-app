"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Cloud, CloudRain, CloudSun, Droplets, MapPin, RefreshCw, Search, Sun, Thermometer, Wind } from "lucide-react";

type Village = { id: string; name: string; province_name: string | null; regency_name: string | null; district_name: string | null };
type WeatherResult = { village?: { name: string; province?: string | null; regency?: string | null; district?: string | null }; data?: unknown; source?: string; fetchedAt?: string; error?: string; needsSetup?: boolean };

function objectValue(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function readable(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  return Array.isArray(value) ? value.map(readable).join(", ") : JSON.stringify(value);
}
function entriesFrom(payload: unknown): [string, unknown][] {
  const root = objectValue(payload);
  const data = root?.data ?? payload;
  const value = Array.isArray(data) ? data[0] : data;
  const record = objectValue(value);
  return record ? Object.entries(record).filter(([, item]) => item === null || ["string", "number", "boolean"].includes(typeof item)).slice(0, 12) : [];
}
function iconFor(label: string) {
  const key = label.toLowerCase();
  if (key.includes("suhu") || key.includes("temperatur") || key.includes("temp")) return Thermometer;
  if (key.includes("hujan") || key.includes("rain") || key.includes("curah")) return CloudRain;
  if (key.includes("angin") || key.includes("wind")) return Wind;
  if (key.includes("lembap") || key.includes("humidity")) return Droplets;
  if (key.includes("cerah") || key.includes("sun")) return Sun;
  return Cloud;
}

export function PublicWeather() {
  const [query, setQuery] = useState("");
  const [villages, setVillages] = useState<Village[]>([]);
  const [selected, setSelected] = useState<Village | null>(null);
  const [weather, setWeather] = useState<WeatherResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (query.trim().length < 2) { setVillages([]); return; }
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/v1/public/weather?search=${encodeURIComponent(query.trim())}`);
        const result = await response.json();
        setVillages(response.ok ? result.data ?? [] : []);
      } catch { setVillages([]); }
      finally { setSearching(false); }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const loadWeather = useCallback(async (village: Village) => {
    setSelected(village); setLoading(true); setWeather(null); setNotice("");
    try {
      const response = await fetch(`/api/v1/public/weather?villageId=${encodeURIComponent(village.id)}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) setNotice(result.error ?? "Data cuaca belum tersedia.");
      else setWeather(result);
    } catch { setNotice("Tidak dapat menghubungi layanan cuaca. Coba kembali."); }
    finally { setLoading(false); }
  }, []);

  const metrics = useMemo(() => entriesFrom(weather?.data), [weather]);
  const location = selected ? [selected.district_name, selected.regency_name, selected.province_name].filter(Boolean).join(", ") : "";
  const stamp = weather?.fetchedAt ? new Date(weather.fetchedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "";

  return <main className="min-h-screen bg-[#f4f7f5] text-[#173b2d]">
    <header className="border-b border-[#e1eae3] bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#245b43]"><ArrowLeft size={17}/> SatuDesa</Link>
        <span className="inline-flex items-center gap-2 rounded-full bg-[#eaf4ed] px-3 py-1.5 text-[11px] font-bold text-[#216443]"><span className="size-2 rounded-full bg-emerald-500"/> Informasi BMKG</span>
      </div>
    </header>
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="max-w-2xl">
        <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#9a7838]">Informasi publik · tanpa login</p>
        <h1 className="mt-3 text-3xl font-bold tracking-[-.04em] sm:text-5xl">Cuaca di wilayah desa.</h1>
        <p className="mt-3 text-sm leading-6 text-[#64776b]">Pilih desa untuk melihat prakiraan cuaca yang disediakan melalui integrasi APIPedia dan BMKG.</p>
      </div>
      <section className="mt-8 rounded-[26px] border border-white bg-white p-4 shadow-[0_20px_60px_-38px_rgba(21,70,45,.25)] sm:p-6">
        <label htmlFor="weather-village" className="text-xs font-bold text-[#315b45]">Cari nama desa atau kelurahan</label>
        <div className="relative mt-2">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8a9b8e]" size={18}/>
          <input id="weather-village" value={query} onChange={event => setQuery(event.target.value)} placeholder="Contoh: Sukamaju" className="h-12 w-full rounded-2xl border border-[#dce8df] bg-[#fbfdfb] pl-11 pr-4 text-sm outline-none transition focus:border-[#6aa17e] focus:ring-4 focus:ring-[#e7f2e9]"/>
        </div>
        {searching && <p className="mt-2 text-xs text-[#718477]">Mencari desa…</p>}
        {villages.length > 0 && <div className="mt-3 divide-y divide-[#edf1ed] overflow-hidden rounded-2xl border border-[#e7eee8]">{villages.map(village => <button key={village.id} type="button" onClick={() => { setQuery(village.name); setVillages([]); void loadWeather(village); }} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-[#f4f8f4]"><MapPin size={17} className="shrink-0 text-[#39805a]"/><span><b className="block text-sm">{village.name}</b><small className="text-xs text-[#829187]">{[village.district_name,village.regency_name,village.province_name].filter(Boolean).join(", ")}</small></span></button>)}</div>}
        {selected && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f0f6f1] px-4 py-3"><div><p className="text-sm font-bold">{selected.name}</p><p className="mt-0.5 text-[11px] text-[#718477]">{location}</p></div><button onClick={() => void loadWeather(selected)} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-[#d4e3d7] bg-white px-3 py-2 text-xs font-bold text-[#286246] disabled:opacity-50"><RefreshCw size={14} className={loading ? "animate-spin" : ""}/> Perbarui</button></div>}
      </section>
      {loading && <div className="mt-6 rounded-3xl border border-[#e4ece5] bg-white p-8 text-center text-sm text-[#6d8072]">Mengambil data cuaca…</div>}
      {notice && <div role="status" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{notice}{notice.includes("administrator desa") && <p className="mt-2 text-xs">Minta administrator desa mengatur kode ADM4 BMKG pada menu Monitoring Cuaca.</p>}</div>}
      {weather && <section className="mt-6 overflow-hidden rounded-[28px] bg-[#123f32] p-5 text-white shadow-xl shadow-[#123f32]/10 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold text-[#b7d5c1]">Prakiraan cuaca wilayah</p><h2 className="mt-1 text-2xl font-bold">{weather.village?.name}</h2><p className="mt-1 text-xs text-[#c2d8c9]">{[weather.village?.district,weather.village?.regency,weather.village?.province].filter(Boolean).join(", ")}</p></div><CloudSun size={42} className="text-[#f4d37c]"/></div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{metrics.map(([key,value])=>{const Icon=iconFor(key);return <div key={key} className="rounded-2xl border border-white/10 bg-white/[.08] p-4"><div className="flex items-center gap-2 text-xs text-[#c4d9cb]"><Icon size={16}/>{key.replaceAll("_"," ")}</div><p className="mt-2 break-words text-lg font-bold">{readable(value)}</p></div>;})}</div>
        {metrics.length===0 && <pre className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-2xl bg-black/15 p-4 text-xs text-[#e4f0e7]">{JSON.stringify(weather.data,null,2)}</pre>}
        <div className="mt-5 border-t border-white/15 pt-4 text-[10px] text-[#b7d5c1]">Sumber: {weather.source} · Diambil: {stamp}. Periksa informasi resmi BMKG untuk keputusan keselamatan.</div>
      </section>}
      <p className="mt-8 text-center text-[11px] leading-5 text-[#8a9a8d]">Informasi ini bersifat prakiraan dan dapat berubah. Untuk peringatan dini dan kondisi darurat, ikuti kanal resmi BMKG dan BPBD setempat.</p>
    </div>
  </main>;
}
