import Link from "next/link";
import { Clock3, ShieldCheck } from "lucide-react";
import { SatuDesaMark } from "@/components/brand/satudesa-logo";
import { getSessionContext } from "@/lib/auth/server";

export default async function PendingAccessPage(){
  const session=await getSessionContext();
  return <main className="satudesa-auth-page flex min-h-screen items-center justify-center bg-[#f5f8ff] px-5 py-10"><section className="w-full max-w-lg rounded-[28px] border border-white bg-white p-8 text-center shadow-[0_28px_90px_-38px_rgba(30,64,175,.3)] sm:p-10"><span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-[#EAF4EF]"><SatuDesaMark className="h-12 w-12"/></span><p className="mt-6 text-[10px] font-bold uppercase tracking-[.2em] text-blue-700">SatuDesa</p><h1 className="mt-3 text-2xl font-bold text-slate-950">Akun menunggu penetapan akses</h1><p className="mt-3 text-sm leading-6 text-slate-500">Email dan identitas akun telah terverifikasi. Administrator perlu mencocokkan identitas Anda dan menetapkan desa serta peran sebelum layanan desa dapat digunakan.</p><div className="mt-6 flex items-start gap-3 rounded-2xl bg-blue-50 p-4 text-left"><Clock3 size={18} className="mt-0.5 shrink-0 text-blue-700"/><p className="text-xs leading-5 text-blue-900">Jangan membuat akun kedua untuk identitas yang sama. Hubungi administrator desa jika proses verifikasi belum selesai.</p></div><p className="mt-5 text-xs text-slate-500">{session?.fullName??"Pengguna"} · {session?.email??""}</p><Link href="/login" className="mt-7 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-xs font-semibold text-white"><ShieldCheck size={15}/> Kembali ke login</Link></section></main>;
}
