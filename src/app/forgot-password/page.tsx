"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Building2, CheckCircle2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const [email,setEmail]=useState("");
  const [busy,setBusy]=useState(false);
  const [sent,setSent]=useState(false);
  const [error,setError]=useState("");
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError("");
    try{const response=await fetch("/api/auth/forgot-password",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email})});const data=await response.json();if(!response.ok)throw new Error(data.error??"Permintaan gagal.");setSent(true);}
    catch(e){setError(e instanceof Error?e.message:"Terjadi kesalahan.");}finally{setBusy(false);}
  }
  return <main className="satudesa-auth-page flex min-h-screen items-center justify-center bg-[#f5f8ff] px-5 py-10"><section className="w-full max-w-md rounded-[28px] border border-white bg-white p-8 shadow-[0_28px_90px_-38px_rgba(30,64,175,.3)] sm:p-10"><Link href="/" className="mb-9 flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-blue-700 text-white"><Building2 size={21}/></span><b className="text-slate-950">SatuDesa</b></Link>{sent?<><span className="flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600"><CheckCircle2 size={25}/></span><h1 className="mt-5 text-2xl font-bold text-slate-950">Periksa email Anda</h1><p className="mt-2 text-sm leading-6 text-slate-500">Jika alamat email terdaftar, tautan untuk mengatur ulang kata sandi akan dikirimkan.</p></>:<><p className="text-[10px] font-bold uppercase tracking-[.2em] text-blue-700">Pemulihan akun</p><h1 className="mt-3 text-2xl font-bold text-slate-950">Lupa kata sandi?</h1><p className="mt-2 text-sm leading-6 text-slate-500">Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat kata sandi baru.</p><form onSubmit={submit} className="mt-7 space-y-4"><div><label htmlFor="email" className="mb-2 block text-xs font-semibold text-slate-700">Alamat email</label><div className="relative"><Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><Input id="email" type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@email.com" className="h-12 rounded-xl pl-10"/></div></div><Button disabled={busy} className="h-12 w-full rounded-xl bg-blue-700 hover:bg-blue-800">{busy?"Mengirim tautan...":"Kirim tautan pemulihan"}</Button>{error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}</form></>}<Link href="/login" className="mt-7 flex items-center justify-center gap-2 text-xs font-semibold text-blue-700"><ArrowLeft size={14}/> Kembali ke halaman masuk</Link></section></main>;
}
