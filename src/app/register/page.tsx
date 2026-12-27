"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, Fingerprint, Mail, MapPin, Phone, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName,setFullName]=useState("");
  const [nik,setNik]=useState("");
  const [email,setEmail]=useState("");
  const [phone,setPhone]=useState("");
  const [address,setAddress]=useState("");
  const [token,setToken]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [otpSent,setOtpSent]=useState(false);
  const [maskedPhone,setMaskedPhone]=useState("");

  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({fullName,nik,email,phone,address})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error??"Pendaftaran gagal.");
      setMaskedPhone(data.phone??phone); setMessage(data.message??"Kode OTP dikirim."); setOtpSent(true);
    } catch(error) {
      setMessage(error instanceof Error?error.message:"Terjadi kesalahan. Silakan coba kembali.");
    } finally {setBusy(false);}
  }

  async function resend() {\n    setBusy(true); setMessage("");\n    try {\n      const response=await fetch("/api/auth/resend-sms-otp",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({nik})});\n      const data=await response.json(); if(!response.ok) throw new Error(data.error??"OTP gagal dikirim ulang.");\n      setMessage(data.message??"OTP baru dikirim.");\n    } catch(error) { setMessage(error instanceof Error?error.message:"OTP gagal dikirim ulang."); }\n    finally { setBusy(false); }\n  }\n\n  async function verify(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response=await fetch("/api/auth/verify-sms-otp",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({nik,token})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error??"Verifikasi OTP gagal.");
      router.replace(data.next??"/auth/set-password"); router.refresh();
    } catch(error) {
      setMessage(error instanceof Error?error.message:"Verifikasi gagal. Silakan coba kembali.");
    } finally {setBusy(false);}
  }

  return <main className="relative flex min-h-screen overflow-hidden bg-[#f5f8ff] px-5 py-6">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_12%_12%,rgba(191,219,254,.7),transparent_35%),radial-gradient(ellipse_at_90%_90%,rgba(224,231,255,.8),transparent_35%)]"/>
    <div className="relative mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-6xl flex-col">
      <header className="flex items-center justify-between"><Link href="/" className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-blue-700 text-white"><Building2 size={21}/></span><b className="text-slate-950">SatuDesa</b></Link><Link href="/" className="flex items-center gap-2 text-xs text-slate-500"><ArrowLeft size={14}/> Beranda</Link></header>
      <div className="flex flex-1 items-center justify-center py-10"><motion.section initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} className="w-full max-w-xl rounded-[28px] border border-white bg-white p-7 shadow-[0_28px_90px_-38px_rgba(30,64,175,.3)] sm:p-10">
        {otpSent ? <div className="py-5"><span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600"><CheckCircle2 size={28}/></span><p className="mt-5 text-center text-[10px] font-bold uppercase tracking-[.2em] text-blue-700">Verifikasi nomor HP</p><h1 className="mt-3 text-center text-2xl font-bold text-slate-950">Masukkan kode OTP</h1><p className="mt-2 text-center text-sm leading-6 text-slate-500">Kami mengirim kode SMS ke {maskedPhone}. Masukkan kode untuk melanjutkan.</p><form onSubmit={verify} className="mt-7 space-y-4"><Input aria-label="Kode OTP" inputMode="numeric" autoComplete="one-time-code" value={token} onChange={e=>setToken(e.target.value.replace(/\D/g,"").slice(0,10))} required minLength={4} maxLength={10} placeholder="Masukkan kode OTP" className="h-14 rounded-xl text-center text-xl tracking-[.35em]"/><Button type="submit" disabled={busy} className="h-12 w-full rounded-xl bg-blue-700 hover:bg-blue-800">{busy?"Memverifikasi...":"Verifikasi OTP"} <ArrowRight size={16}/></Button>{message&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{message}</p>}</form><button type="button" disabled={busy} onClick={resend} className="mt-5 w-full text-xs font-semibold text-blue-700 disabled:opacity-50">Kirim ulang kode OTP</button><button type="button" onClick={()=>{setOtpSent(false);setMessage("");setToken("");}} className="mt-3 w-full text-xs text-slate-500">Kembali dan periksa data pendaftaran</button></div> : <>
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-blue-700">Buat akun SatuDesa</p><h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">Daftar akun</h1><p className="mt-2 text-sm leading-6 text-slate-500">Lengkapi identitas. Verifikasi dilakukan melalui SMS, lalu Anda membuat password.</p>
          <form onSubmit={submit} className="mt-7 space-y-4">
            <div><label htmlFor="fullName" className="mb-2 block text-xs font-semibold text-slate-700">Nama lengkap</label><div className="relative"><UserRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><Input id="fullName" value={fullName} onChange={e=>setFullName(e.target.value)} required minLength={2} maxLength={120} autoComplete="name" placeholder="Nama sesuai identitas" className="h-12 rounded-xl pl-10"/></div></div>
            <div><label htmlFor="nik" className="mb-2 block text-xs font-semibold text-slate-700">Nomor Induk Kependudukan (NIK)</label><div className="relative"><Fingerprint size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><Input id="nik" inputMode="numeric" autoComplete="off" value={nik} onChange={e=>setNik(e.target.value.replace(/\D/g,"").slice(0,16))} required minLength={16} maxLength={16} pattern="[0-9]{16}" placeholder="16 digit NIK" className="h-12 rounded-xl pl-10"/></div><p className="mt-1.5 text-[10px] text-slate-400">NIK dienkripsi dan tidak ditampilkan secara utuh.</p></div>
            <div><label htmlFor="email" className="mb-2 block text-xs font-semibold text-slate-700">Email aktif</label><div className="relative"><Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><Input id="email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email" placeholder="nama@email.com" className="h-12 rounded-xl pl-10"/></div></div>
            <div><label htmlFor="phone" className="mb-2 block text-xs font-semibold text-slate-700">Nomor HP</label><div className="relative"><Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><Input id="phone" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} required minLength={8} maxLength={24} autoComplete="tel" placeholder="08xxxxxxxxxx" className="h-12 rounded-xl pl-10"/></div></div>
            <div><label htmlFor="address" className="mb-2 block text-xs font-semibold text-slate-700">Alamat lengkap</label><div className="relative"><MapPin size={16} className="absolute left-3.5 top-4 text-slate-400"/><textarea id="address" value={address} onChange={e=>setAddress(e.target.value)} required minLength={5} maxLength={500} autoComplete="street-address" placeholder="Jalan, RT/RW, dusun, desa/kelurahan, kecamatan" className="min-h-24 w-full rounded-xl border border-input bg-background px-10 py-3 text-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"/></div></div>
            <Button type="submit" disabled={busy} className="h-12 w-full rounded-xl bg-blue-700 hover:bg-blue-800">{busy?"Memproses pendaftaran...":"Daftar dan kirim OTP"} <ArrowRight size={16}/></Button>
            {message&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{message}</p>}
          </form><p className="mt-6 text-center text-xs text-slate-500">Sudah memiliki akun? <Link href="/login" className="font-bold text-blue-700">Masuk</Link></p><p className="mt-5 text-center text-[10px] leading-5 text-slate-400">Akses layanan desa aktif setelah identitas dan keanggotaan wilayah diverifikasi administrator.</p>
        </>}
      </motion.section></div><p className="text-center text-[10px] text-slate-400">© {new Date().getFullYear()} SatuDesa</p>
    </div>
  </main>;
}
