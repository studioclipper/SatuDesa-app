"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Cloud, KeyRound, LoaderCircle, Save, ShieldCheck, TestTube2 } from "lucide-react";

const services = [
  { key: "bmkg", name: "BMKG", description: "Gempa terkini, gempa dirasakan, magnitudo 5+, dan prakiraan cuaca desa." },
  { key: "holidays", name: "Hari Libur Nasional", description: "Kalender libur nasional, cuti bersama, dan perhitungan hari kerja." },
  { key: "ocrKtp", name: "OCR KTP", description: "Ekstraksi data KTP untuk membantu pengisian formulir; wajib diverifikasi petugas." },
  { key: "ocrSim", name: "OCR SIM", description: "Ekstraksi nomor, nama, alamat, golongan, dan masa berlaku SIM." },
  { key: "schools", name: "Data Sekolah", description: "Pencarian sekolah berdasarkan nama, NPSN, wilayah, dan jenjang." },
  { key: "universities", name: "Data Universitas", description: "Direktori perguruan tinggi, domain, dan situs resmi." },
  { key: "hospitals", name: "Data Rumah Sakit", description: "Pencarian rumah sakit berdasarkan nama dan provinsi." },
  { key: "npwp", name: "Validasi NPWP", description: "Parsing struktur NPWP 15/16 digit; bukan verifikasi status wajib pajak di DJP." },
] as const;

type Settings = { configured: boolean; hasToken: boolean; enabledServices: Record<string, boolean>; updatedAt: string | null };

export function ApipediaSettings() {
  const [settings, setSettings] = useState<Settings>({ configured: false, hasToken: false, enabledServices: {}, updatedAt: null });
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState("");
  const [testResult, setTestResult] = useState<"success" | "error" | null>(null);

  useEffect(() => {
    fetch("/api/v1/platform/integrations/apipedia", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Gagal memuat pengaturan.");
        setSettings(data);
      })
      .catch((error) => setNotice(error.message))
      .finally(() => setLoading(false));
  }, []);

  function toggle(key: string, enabled: boolean) {
    setSettings((current) => ({ ...current, enabledServices: { ...current.enabledServices, [key]: enabled } }));
  }

  async function save() {
    setSaving(true); setNotice(""); setTestResult(null);
    try {
      const response = await fetch("/api/v1/platform/integrations/apipedia", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, enabledServices: settings.enabledServices }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Gagal menyimpan konfigurasi.");
      setToken("");
      setSettings((current) => ({ ...current, configured: true, hasToken: true }));
      setNotice("Pengaturan APIPedia berhasil disimpan.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Terjadi kesalahan."); }
    finally { setSaving(false); }
  }

  async function testConnection() {
    setTesting(true); setNotice(""); setTestResult(null);
    try {
      const response = await fetch("/api/v1/apipedia/me/quota", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok || data.is_success === false) throw new Error(data.message ?? data.error ?? "Tes koneksi gagal.");
      setTestResult("success"); setNotice("Koneksi APIPedia berhasil. Token dapat digunakan.");
    } catch (error) { setTestResult("error"); setNotice(error instanceof Error ? error.message : "Tes koneksi gagal."); }
    finally { setTesting(false); }
  }

  return <main className="min-h-screen bg-slate-50 p-4 text-slate-900 dark:bg-slate-950 dark:text-white sm:p-7">
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/platform" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"><ArrowLeft size={16}/> Kembali ke Superadmin</Link>
      <header><div className="flex items-center gap-3"><span className="flex size-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><Cloud size={24}/></span><div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-700">Pusat integrasi</p><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">APIPedia API Gateway</h1></div></div><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">Kelola satu token untuk delapan layanan eksternal SatuDesa. Pengaturan ini hanya dapat dibuka oleh Superadmin Platform.</p></header>
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"><div className="flex gap-3"><ShieldCheck className="mt-0.5 shrink-0" size={20}/><div><b>Token dilindungi enkripsi server</b><p className="mt-1 text-xs leading-5">Token tidak dikirim kembali ke browser, tidak ditampilkan ke pengguna lain, dan seluruh panggilan API diteruskan melalui server SatuDesa.</p></div></div></section>
      <section className="rounded-2xl border bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex items-center gap-2"><KeyRound size={18}/><h2 className="font-bold">Autentikasi APIPedia</h2></div>
        <label className="mt-4 block text-xs font-semibold text-slate-600 dark:text-slate-300">API Token</label>
        <input value={token} onChange={(event) => setToken(event.target.value)} type="password" autoComplete="new-password" placeholder={settings.hasToken ? "Token tersimpan — isi hanya jika ingin mengganti" : "Masukkan token apk_..."} className="mt-2 w-full rounded-xl border bg-white px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-950"/>
        <p className="mt-2 text-[11px] text-slate-500">{settings.hasToken ? "Token sudah tersimpan. Kosongkan untuk mempertahankan token saat ini." : "Buat token melalui console.apipedia.id → menu Token."}</p>
        <div className="mt-4 flex flex-wrap gap-2"><button onClick={save} disabled={saving || loading} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:opacity-50">{saving ? <LoaderCircle className="animate-spin" size={15}/> : <Save size={15}/>} Simpan pengaturan</button><button onClick={testConnection} disabled={testing || !settings.hasToken} className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800">{testing ? <LoaderCircle className="animate-spin" size={15}/> : <TestTube2 size={15}/>} Tes koneksi</button></div>
        {notice && <p role="status" className={`mt-4 rounded-xl px-3 py-2.5 text-xs ${testResult === "error" || notice.toLowerCase().includes("gagal") || notice.toLowerCase().includes("belum") ? "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-200" : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"}`}>{notice}</p>}
        {settings.updatedAt && <p className="mt-3 text-[10px] text-slate-400">Terakhir diperbarui: {new Date(settings.updatedAt).toLocaleString("id-ID")}</p>}
      </section>
      <section className="rounded-2xl border bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="mb-4"><h2 className="font-bold">Aktivasi layanan</h2><p className="mt-1 text-xs text-slate-500">Aktifkan hanya layanan yang akan digunakan oleh modul SatuDesa.</p></div>
        <div className="divide-y dark:divide-slate-800">{services.map((service) => <label key={service.key} className="flex cursor-pointer items-start justify-between gap-4 py-4"><span><b className="block text-sm">{service.name}</b><span className="mt-1 block max-w-2xl text-xs leading-5 text-slate-500">{service.description}</span></span><input type="checkbox" checked={settings.enabledServices[service.key] === true} onChange={(event) => toggle(service.key, event.target.checked)} className="mt-1 size-4 accent-emerald-700"/></label>)}</div>
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[11px] leading-5 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"><CheckCircle2 size={16} className="mt-0.5 shrink-0"/> Perubahan aktivasi berlaku setelah tombol Simpan pengaturan ditekan.</div>
      </section>
      <p className="text-[11px] leading-5 text-slate-400">Catatan: OCR hanya membantu ekstraksi dan hasilnya harus diperiksa petugas. Parsing NPWP bukan konfirmasi validitas status perpajakan dari DJP. Data direktori sekolah, universitas, dan rumah sakit mengikuti sumber serta tanggal pembaruan APIPedia.</p>
    </div>
  </main>;
}
