"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, Phone, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (password !== confirm) { setMessage("Konfirmasi kata sandi tidak sama."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fullName, email, phone, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Pendaftaran gagal.");
      setSubmitted(true);
      if (data.confirmationRequired) setMessage("Tautan verifikasi telah dikirim ke email Anda. Periksa kotak masuk atau folder spam.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan. Silakan coba lagi.");
    } finally { setBusy(false); }
  }

  return <main className="relative flex min-h-screen overflow-hidden bg-[#f5f8ff] px-5 py-6">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_12%_12%,rgba(191,219,254,.7),transparent_35%),radial-gradient(ellipse_at_90%_90%,rgba(224,231,255,.8),transparent_35%)]" />
    <div className="relative mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-6xl flex-col">
      <header className="flex items-center justify-between"><Link href="/" className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-blue-700 text-white"><Building2 size={21}/></span><b className="text-slate-950">SatuDesa</b></Link><Link href="/" className="flex items-center gap-2 text-xs text-slate-500"><ArrowLeft size={14}/> Beranda</Link></header>
      <div className="flex flex-1 items-center justify-center py-10"><motion.section initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} className="w-full max-w-xl rounded-[28px] border border-white bg-white p-7 shadow-[0_28px_90px_-38px_rgba(30,64,175,.3)] sm:p-10">
        {submitted ? <div className="py-8 text-center"><span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600"><CheckCircle2 size={28}/></span><h1 className="mt-5 text-2xl font-bold text-slate-950">Pendaftaran diterima</h1><p className="mt-3 text-sm leading-6 text-slate-500">Akun Anda berhasil dibuat. Setelah verifikasi email, administrator desa perlu menetapkan desa dan peran sebelum workspace dapat digunakan.</p>{message && <p role="status" className="mt-5 rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-800">{message}</p>}<Link href="/login" className="mt-7 inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-xs font-semibold text-white">Kembali ke halaman masuk <ArrowRight size={15}/></Link></div> : <>
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-blue-700">Buat akun SatuDesa</p><h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">Daftar akun</h1><p className="mt-2 text-sm leading-6 text-slate-500">Isi informasi dasar untuk memulai proses pendaftaran akun.</p>
          <form onSubmit={submit} className="mt-7 space-y-4">
            <div><label htmlFor="fullName" className="mb-2 block text-xs font-semibold text-slate-700">Nama lengkap</label><div className="relative"><UserRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><Input id="fullName" value={fullName} onChange={e=>setFullName(e.target.value)} required minLength={2} maxLength={120} autoComplete="name" placeholder="Nama sesuai identitas" className="h-12 rounded-xl pl-10"/></div></div>
            <div><label htmlFor="email" className="mb-2 block text-xs font-semibold text-slate-700">Alamat email</label><div className="relative"><Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><Input id="email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email" placeholder="nama@email.com" className="h-12 rounded-xl pl-10"/></div></div>
            <div><label htmlFor="phone" className="mb-2 block text-xs font-semibold text-slate-700">Nomor telepon <span className="font-normal text-slate-400">(opsional)</span></label><div className="relative"><Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><Input id="phone" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel" placeholder="08xxxxxxxxxx" className="h-12 rounded-xl pl-10"/></div></div>
            <div><label htmlFor="password" className="mb-2 block text-xs font-semibold text-slate-700">Kata sandi</label><div className="relative"><LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><Input id="password" type={show?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} autoComplete="new-password" placeholder="Minimal 8 karakter" className="h-12 rounded-xl pl-10 pr-11"/><button type="button" onClick={()=>setShow(!show)} aria-label={show?"Sembunyikan kata sandi":"Tampilkan kata sandi"} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{show?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></div>
            <div><label htmlFor="confirm" className="mb-2 block text-xs font-semibold text-slate-700">Konfirmasi kata sandi</label><Input id="confirm" type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" placeholder="Ulangi kata sandi" className="h-12 rounded-xl"/></div>
            <Button type="submit" disabled={busy} className="h-12 w-full rounded-xl bg-blue-700 hover:bg-blue-800">{busy?"Membuat akun...":"Buat akun"} <ArrowRight size={16}/></Button>
            {message && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{message}</p>}
          </form><p className="mt-6 text-center text-xs text-slate-500">Sudah memiliki akun? <Link href="/login" className="font-bold text-blue-700">Masuk</Link></p><p className="mt-5 text-center text-[10px] leading-5 text-slate-400">Pendaftaran tidak otomatis memberikan akses ke data desa. Penetapan desa dan peran dilakukan administrator.</p>
        </>}
      </motion.section></div>
      <p className="text-center text-[10px] text-slate-400">© {new Date().getFullYear()} SatuDesa</p>
    </div>
  </main>;
}
