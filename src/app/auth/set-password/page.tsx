"use client";

import Link from "next/link";
import { SatuDesaLogo } from "@/components/brand/satudesa-logo";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function SetPasswordPage(){
  const router=useRouter();const [password,setPassword]=useState("");const [confirm,setConfirm]=useState("");const [error,setError]=useState("");const [busy,setBusy]=useState(false);
  async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setError("");if(password!==confirm){setError("Konfirmasi password tidak sama.");return;}setBusy(true);try{const r=await fetch("/api/auth/set-password",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({password})});const d=await r.json();if(!r.ok)throw new Error(d.error??"Password gagal disimpan.");router.replace("/pending-access");router.refresh();}catch(e){setError(e instanceof Error?e.message:"Terjadi kesalahan.");}finally{setBusy(false);}}
  return <main className="satudesa-auth-page flex min-h-screen items-center justify-center bg-[#f5f8ff] px-5 py-10"><section className="w-full max-w-md rounded-[28px] border border-white bg-white p-8 shadow-[0_28px_90px_-38px_rgba(30,64,175,.3)] sm:p-10"><Link href="/" className="mb-9 flex items-center gap-3"><SatuDesaLogo markClassName="h-10 w-10 shrink-0"/></Link><p className="text-[10px] font-bold uppercase tracking-[.2em] text-blue-700">Aktivasi akun</p><h1 className="mt-3 text-2xl font-bold text-slate-950">Buat password</h1><p className="mt-2 text-sm leading-6 text-slate-500">Pendaftaran berhasil. Buat password minimal 10 karakter untuk mengamankan akun dan login berikutnya.</p><form onSubmit={submit} className="mt-7 space-y-4"><div><label htmlFor="password" className="mb-2 block text-xs font-semibold text-slate-700">Password baru</label><div className="relative"><LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><Input id="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={10} maxLength={72} autoComplete="new-password" className="h-12 rounded-xl pl-10"/></div></div><div><label htmlFor="confirm" className="mb-2 block text-xs font-semibold text-slate-700">Konfirmasi password</label><Input id="confirm" type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} required minLength={10} maxLength={72} autoComplete="new-password" className="h-12 rounded-xl"/></div><Button disabled={busy} className="h-12 w-full rounded-xl bg-blue-700 hover:bg-blue-800">{busy?"Menyimpan...":"Simpan password"}</Button>{error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}</form></section></main>;
}
