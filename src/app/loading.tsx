"use client";

import { LoaderCircle } from "lucide-react";

export default function Loading() {
  return (
    <main
      className="flex min-h-[100dvh] items-center justify-center bg-[#f1f6f3] px-6 text-[#18342f]"
      role="status"
      aria-live="polite"
      aria-label="Memuat halaman SatuDesa"
    >
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#dce8e1] bg-white px-8 py-9 shadow-[0_24px_70px_-38px_rgba(25,73,52,.25)]">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-[#eaf4ef] text-[#176b55]">
          <LoaderCircle size={25} className="animate-spin" aria-hidden="true" />
        </span>
        <div className="text-center">
          <p className="text-sm font-bold">SatuDesa</p>
          <p className="mt-1 text-xs text-slate-500">Sedang menyiapkan halaman…</p>
        </div>
        <span className="h-1 w-36 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Memuat">
          <span className="block h-full w-1/3 rounded-full bg-[#176b55] animate-[sd-progress_1.15s_ease-in-out_infinite]" />
        </span>
      </div>
    </main>
  );
}
