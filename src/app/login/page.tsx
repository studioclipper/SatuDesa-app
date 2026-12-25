"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Building2, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Login gagal.");
      router.replace(data.nextPath ?? "/dashboard");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-screen overflow-hidden bg-[#f5f8ff]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_10%_15%,rgba(191,219,254,.7),transparent_36%),radial-gradient(ellipse_at_90%_85%,rgba(224,231,255,.8),transparent_36%)]" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 py-6 lg:px-8">
        <header className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-blue-700 text-white"><Building2 size={21} /></span>
            <span className="text-base font-bold tracking-tight text-slate-950">SatuDesa</span>
          </Link>
          <Link href="/" className="flex items-center gap-2 text-xs font-medium text-slate-500 hover:text-blue-700"><ArrowLeft size={14} /> Beranda</Link>
        </header>
        <div className="flex flex-1 items-center justify-center py-10">
          <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45 }} className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-white bg-white shadow-[0_28px_90px_-38px_rgba(30,64,175,.35)] lg:grid-cols-[1.02fr_.98fr]">
            <div className="relative hidden min-h-[590px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#102c65] via-[#174ca8] to-[#3730a3] p-10 text-white lg:flex">
              <div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full border border-white/10" />
              <div className="pointer-events-none absolute -bottom-36 -left-24 size-96 rounded-full border border-white/10" />
              <div className="relative">
                <Building2 size={32} />
                <p className="mt-14 text-[10px] font-bold uppercase tracking-[.24em] text-blue-200">SatuDesa workspace</p>
                <h1 className="mt-4 max-w-sm text-4xl font-bold leading-[1.15]">Pelayanan publik, dalam satu ekosistem.</h1>
                <p className="mt-5 max-w-sm text-sm leading-7 text-blue-100">Satu ruang kerja terpadu untuk administrasi pemerintahan desa dan pelayanan masyarakat.</p>
              </div>
              <div className="relative flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <ShieldCheck size={22} />
                <span className="text-xs leading-5 text-blue-50">Akses disesuaikan dengan peran, desa, dan wilayah kerja.</span>
              </div>
            </div>
            <div className="flex items-center p-7 sm:p-10 lg:p-12">
              <div className="mx-auto w-full max-w-md">
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-blue-700">Selamat datang kembali</p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">Masuk ke SatuDesa</h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">Gunakan akun terdaftar untuk membuka workspace Anda.</p>
                <form onSubmit={submit} className="mt-8 space-y-5">
                  <div>
                    <label htmlFor="email" className="mb-2 block text-xs font-semibold text-slate-700">Alamat email</label>
                    <div className="relative"><Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><Input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="nama@email.com" className="h-12 rounded-xl pl-10" /></div>
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between"><label htmlFor="password" className="text-xs font-semibold text-slate-700">Kata sandi</label><Link href="/forgot-password" className="text-[11px] font-semibold text-blue-700 hover:text-blue-900">Lupa kata sandi?</Link></div>
                    <div className="relative"><LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><Input id="password" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required placeholder="Masukkan kata sandi" className="h-12 rounded-xl pl-10 pr-11" /><button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
                  </div>
                  <Button type="submit" disabled={busy} className="h-12 w-full rounded-xl bg-blue-700 font-semibold hover:bg-blue-800">{busy ? "Memverifikasi akun..." : "Masuk ke workspace"} <ArrowRight size={16} /></Button>
                  {message && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs leading-5 text-rose-700">{message}</p>}
                </form>
                <p className="mt-7 text-center text-xs text-slate-500">Belum memiliki akun? <Link href="/register" className="font-bold text-blue-700 hover:text-blue-900">Daftar sekarang</Link></p>
                <p className="mt-8 text-center text-[10px] leading-5 text-slate-400">Akun baru akan mendapatkan akses setelah diverifikasi dan ditetapkan peran oleh administrator desa.</p>
              </div>
            </div>
          </motion.section>
        </div>
        <p className="pb-2 text-center text-[10px] text-slate-400">© {new Date().getFullYear()} SatuDesa · Platform Digital Pemerintahan Desa</p>
      </div>
    </main>
  );
}
