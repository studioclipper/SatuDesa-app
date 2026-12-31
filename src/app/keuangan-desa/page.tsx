import Link from "next/link";
import { ArrowLeft, Landmark } from "lucide-react";
import { requireRole } from "@/lib/auth/server";
import { roleLabels } from "@/lib/auth/roles";
import { FinanceWorkspace } from "@/components/portal/finance-workspace";

export default async function VillageFinancePage(){
  const context=await requireRole(["village_admin","village_head","village_secretary","operator"]);
  return <main className="min-h-screen bg-slate-50 px-4 py-6 text-slate-950 dark:bg-slate-950 dark:text-slate-100 sm:px-7">
    <div className="mx-auto max-w-7xl space-y-7">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"><Landmark size={22}/></span><div><p className="text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">SatuDesa · Keuangan</p><h1 className="text-2xl font-bold">Manajemen Keuangan Desa</h1><p className="mt-1 text-xs text-slate-500">{context.villageName} · {roleLabels[context.role]}</p></div></div>
        <Link href={roleLabels[context.role]==="Admin Pemerintah Desa"?"/village-admin":context.role==="village_head"?"/village-head":context.role==="village_secretary"?"/village-secretary":"/operator"} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-white dark:border-slate-700 dark:hover:bg-slate-900"><ArrowLeft size={15}/> Kembali ke dashboard</Link>
      </header>
      <FinanceWorkspace role={context.role}/>
      <footer className="border-t border-slate-200 pt-5 text-[11px] text-slate-400 dark:border-slate-800">SatuDesa · Data keuangan dibatasi berdasarkan keanggotaan desa dan hak akses.</footer>
    </div>
  </main>;
}
