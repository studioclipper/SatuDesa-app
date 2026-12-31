"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Fingerprint, LockKeyhole, ShieldCheck } from "lucide-react";
import { SatuDesaLogo } from "@/components/brand/satudesa-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const [nik, setNik] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nik, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Login gagal.");
      router.replace(data.nextPath ?? "/pending-access");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Login gagal. Silakan coba kembali.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="satudesa-login relative flex min-h-screen overflow-hidden bg-[#f5f8ff]">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_10%_15%,rgba(191,219,254,.7),transparent_36%),radial-gradient(ellipse_at_90%_85%,rgba(224,231,255,.8),transparent_36%)]"/>
    <div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 py-6 lg:px-8">
      <header className="flex items-center justify-between"><Link href="/" className="flex items-center gap-3"><SatuDesaLogo markClassName="h-10 w-10 shrink-0"/></Link><Link href="/" className="flex items-center gap-2 text-xs font-medium text-slate-500 hover:text-blue-700"><ArrowLeft size={14}/> Beranda</Link></header>
      <div className="flex flex-1 items-center justify-center py-10"><motion.section initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.45}} className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-white bg-white shadow-[0_28px_90px_-38px_rgba(30,64,175,.35)] lg:grid-cols-[1.02fr_.98fr]">
        <div className="relative hidden min-h-[590px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#102c65] via-[#174ca8] to-[#3730a3] p-10 text-white lg:flex"><div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full border border-white/10"/><div className="pointer-events-none absolute -bottom-36 -left-24 size-96 rounded-full border border-white/10"/><div className="relative"><span className="inline-flex rounded-2xl bg-white px-4 py-3 shadow-sm"><SatuDesaLogo markClassName="h-10 w-10 shrink-0"/></span><p className="mt-14 text-[10px] font-bold uppercase tracking-[.24em] text-blue-200">SatuDesa workspace</p><h1 className="mt-4 max-w-sm text-4xl font-bold leading-[1.15]">Pelayanan publik, dalam satu ekosistem.</h1><p className="mt-5 max-w-sm text-sm leading-7 text-blue-100">Satu ruang kerja terpadu untuk administrasi pemerintahan desa dan pelayanan masyarakat.</p></div><div className="relative flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur"><ShieldCheck size={22}/><span className="text-xs leading-5 text-blue-50">Masuk dengan NIK dan password akun Anda.</span></div></div>
        <div className="flex items-center p-7 sm:p-10 lg:p-12"><div className="mx-auto w-full max-w-md">
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-blue-700">Selamat datang kembali</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">Masuk ke SatuDesa</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">Masukkan NIK dan password akun Anda.</p>
          <form onSubmit={submitLogin} className="relative z-10 mt-8 space-y-5">
            <div><label htmlFor="nik" className="mb-2 block text-xs font-semibold text-slate-700">NIK</label><div className="relative"><Fingerprint size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><Input id="nik" inputMode="numeric" autoComplete="username" value={nik} onChange={e=>setNik(e.target.value.replace(/\D/g,"").slice(0,16))} required minLength={16} maxLength={16} pattern="[0-9]{16}" placeholder="Masukkan 16 digit NIK" className="h-12 rounded-xl pl-10"/></div></div>
            <div><div className="mb-2 flex items-center justify-between"><label htmlFor="password" className="text-xs font-semibold text-slate-700">Password</label><Link href="/forgot-password" className="text-[11px] font-semibold text-blue-700">Lupa password?</Link></div><div className="relative"><LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><Input id="password" type={show?"text":"password"} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Masukkan password" className="h-12 rounded-xl pl-10 pr-11"/><button type="button" onClick={()=>setShow(!show)} aria-label={show?"Sembunyikan password":"Tampilkan password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{show?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></div>
            <Button type="submit" loading={busy} disabled={busy} className="h-12 w-full rounded-xl bg-blue-700 font-semibold hover:bg-blue-800">{busy?"Memeriksa akun...":"Masuk"} <ArrowRight size={16}/></Button>
          </form>
          {message&&<p role="alert" className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-800">{message}</p>}
          <p className="mt-7 text-center text-xs text-slate-500">Belum memiliki akun? <Link href="/register" className="font-bold text-blue-700 hover:text-blue-900">Daftar sekarang</Link></p>
          <p className="mt-8 text-center text-[10px] leading-5 text-slate-400">Akses workspace mengikuti penetapan desa dan peran oleh administrator.</p>
        </div></div>
      </motion.section></div><p className="pb-2 text-center text-[10px] text-slate-400">© {new Date().getFullYear()} SatuDesa · Platform Digital Pemerintahan Desa</p>
    </div>
  </main>;
}
