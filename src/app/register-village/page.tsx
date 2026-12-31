"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, ClipboardCheck, UserRound } from "lucide-react";
import { SatuDesaLogo } from "@/components/brand/satudesa-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const fields = [
  { name: "villageName", label: "Nama desa", placeholder: "Contoh: Desa Sukamaju" },
  { name: "villageCode", label: "Kode desa", placeholder: "Contoh: 3374012001" },
  { name: "provinceName", label: "Provinsi", placeholder: "Nama provinsi" },
  { name: "regencyName", label: "Kabupaten / kota", placeholder: "Nama kabupaten atau kota" },
  { name: "districtName", label: "Kecamatan", placeholder: "Nama kecamatan" },
] as const;

export default function RegisterVillagePage() {
  const [role, setRole] = useState<"village_head" | "village_admin">("village_head");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [identity, setIdentity] = useState<{ fullName: string; email: string; phone: string; nikMasked: string } | null>(null);
  const [identityLoading, setIdentityLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/public/village-registrations", { method: "GET", cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Data akun tidak dapat dimuat.");
        if (active) setIdentity(result.identity);
      })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Silakan login kembali."); })
      .finally(() => { if (active) setIdentityLoading(false); });
    return () => { active = false; };
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const response = await fetch("/api/v1/public/village-registrations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...payload, requestedRole: role }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Pendaftaran desa gagal.");
      window.location.assign(result.next ?? "/pending-access");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan. Silakan coba kembali.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="relative min-h-screen overflow-hidden bg-[#f5f8ff] px-4 py-6 text-slate-900 sm:px-6">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_10%_10%,rgba(191,219,254,.65),transparent_35%),radial-gradient(ellipse_at_90%_85%,rgba(209,250,229,.55),transparent_34%)]" />
    <div className="relative mx-auto max-w-5xl">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="SatuDesa beranda"><SatuDesaLogo markClassName="h-10 w-10 shrink-0" /></Link>
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-blue-700"><ArrowLeft size={14} /> Kembali ke beranda</Link>
      </header>
      <div className="grid items-start gap-8 py-10 lg:grid-cols-[.8fr_1.2fr] lg:py-14">
        <motion.aside initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="pt-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/80 px-3 py-2 text-[10px] font-bold uppercase tracking-[.16em] text-blue-800"><Building2 size={14} /> Kemitraan desa</span>
          <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight text-slate-950 sm:text-5xl">Daftarkan desa Anda di SatuDesa.</h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-slate-600">Mulai digitalisasi administrasi dan pelayanan desa. Isi data desa serta identitas pendaftar untuk diajukan kepada tim Superadmin.</p>
          <div className="mt-8 space-y-4">
            {[["01","Isi data desa dan kontak pendaftar."],["02","Superadmin memeriksa pengajuan."],["03","Setelah disetujui, akun dan dashboard desa aktif."]].map(([n,t])=><div key={n} className="flex items-start gap-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-white text-xs font-bold text-blue-700 shadow-sm">{n}</span><p className="pt-1 text-xs leading-5 text-slate-600">{t}</p></div>)}
          </div>
        </motion.aside>
        <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="rounded-[26px] border border-white bg-white p-5 shadow-[0_28px_90px_-38px_rgba(30,64,175,.25)] sm:p-8">
          <div className="mb-6"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-blue-700">Formulir pengajuan</p><h2 className="mt-2 text-2xl font-bold tracking-tight">Informasi desa dan akun</h2><p className="mt-2 text-xs leading-5 text-slate-500">Role akan diberikan setelah pengajuan disetujui Superadmin.</p></div>
          <form onSubmit={submit} className="space-y-5">
            <section><h3 className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800"><Building2 size={15} /> Data desa</h3><div className="grid gap-3 sm:grid-cols-2">{fields.map(field=><label key={field.name} className="grid gap-1.5 text-[11px] font-semibold text-slate-600">{field.label}<Input name={field.name} required minLength={2} maxLength={field.name==="villageCode"?30:160} pattern={field.name==="villageCode"?"[A-Za-z0-9-]+":undefined} placeholder={field.placeholder} className="h-11 rounded-xl" /></label>)}</div><label className="mt-3 grid gap-1.5 text-[11px] font-semibold text-slate-600">Alamat kantor desa<textarea name="address" required minLength={5} maxLength={500} placeholder="Alamat lengkap kantor desa" className="min-h-20 rounded-xl border border-input bg-background px-3 py-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" /></label></section>
            <section className="border-t border-slate-100 pt-5"><h3 className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800"><UserRound size={15} /> Identitas pendaftar</h3><p className="mb-3 text-[11px] leading-5 text-slate-500">Identitas diambil otomatis dari akun yang sedang login dan tidak dapat diubah dari formulir ini.</p>{identityLoading ? <div className="grid gap-3 sm:grid-cols-2"><div className="h-11 animate-pulse rounded-xl bg-slate-100"/><div className="h-11 animate-pulse rounded-xl bg-slate-100"/><div className="h-11 animate-pulse rounded-xl bg-slate-100"/></div> : identity ? <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">NIK akun<Input value={identity.nikMasked} readOnly className="h-11 rounded-xl bg-slate-50 text-slate-600" /></label><label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">Nama lengkap<Input value={identity.fullName} readOnly className="h-11 rounded-xl bg-slate-50 text-slate-600" /></label><label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">Email akun<Input value={identity.email} readOnly className="h-11 rounded-xl bg-slate-50 text-slate-600" /></label><label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">Nomor WhatsApp<Input value={identity.phone} readOnly className="h-11 rounded-xl bg-slate-50 text-slate-600" /></label></div> : <p role="alert" className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">Data akun tidak tersedia. Silakan login kembali atau lengkapi profil akun Anda.</p>}</section>
            <section className="border-t border-slate-100 pt-5"><h3 className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800"><ClipboardCheck size={15} /> Role yang diajukan</h3><div className="grid gap-3 sm:grid-cols-2">{([{value:"village_head",title:"Kepala Desa",detail:"Akses kepemimpinan dan persetujuan layanan."},{value:"village_admin",title:"Admin Pemerintah Desa",detail:"Akses pengelolaan administrasi dan operasional."}] as const).map(option=><button key={option.value} type="button" onClick={()=>setRole(option.value)} aria-pressed={role===option.value} className={`rounded-xl border p-4 text-left transition active:scale-[.99] ${role===option.value?"border-blue-600 bg-blue-50 ring-2 ring-blue-100":"border-slate-200 hover:border-blue-200"}`}><span className="flex items-center justify-between text-xs font-bold">{option.title}{role===option.value&&<CheckCircle2 size={16} className="text-blue-700" />}</span><span className="mt-2 block text-[10px] leading-5 text-slate-500">{option.detail}</span></button>)}</div></section>
            {message&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{message}</p>}
            <Button type="submit" disabled={busy || identityLoading || !identity} className="h-12 w-full rounded-xl bg-blue-700 text-white hover:bg-blue-800">{busy?"Mengirim pengajuan...":"Kirim pendaftaran desa"} <ArrowRight size={16} /></Button>
            <p className="text-center text-[10px] leading-5 text-slate-400">Dengan mengirim formulir, Anda menyatakan data yang diberikan benar. Pengajuan harus diverifikasi sebelum akses desa diaktifkan.</p>
          </form>
          <p className="mt-5 text-center text-xs text-slate-500">Sudah memiliki akun? <Link href="/login" className="font-bold text-blue-700">Masuk</Link></p>
        </motion.section>
      </div>
      <footer className="pb-4 text-center text-[10px] text-slate-400">© {new Date().getFullYear()} SatuDesa</footer>
    </div>
  </main>;
}
