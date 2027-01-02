"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { SatuDesaLogo } from "@/components/brand/satudesa-logo";

const items = [
  { label: "Tentang", href: "#keunggulan", detail: "Mengenal SatuDesa" },
  { label: "Layanan", href: "#layanan", detail: "Fitur dan layanan desa" },
  { label: "Informasi", href: "#informasi", detail: "Panduan dan wawasan desa" },
  { label: "Cuaca BMKG", href: "/cuaca", detail: "Prakiraan cuaca desa" },
];

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const updateScrollState = () => setScrolled(window.scrollY > 18);
    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollState);
  }, []);

  return (
    <header className={"public-header sticky top-0 z-50 border-b backdrop-blur-xl transition-all duration-300 " + (scrolled ? "public-header-scrolled" : "")}>
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="SatuDesa — beranda" className="shrink-0"><SatuDesaLogo markClassName="h-10 w-10 shrink-0" /></Link>
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
          {items.map((item) => <Link key={item.href} href={item.href} className="rounded-xl px-4 py-2.5 text-[13px] font-semibold text-slate-600 transition hover:bg-[#edf5f0] hover:text-[#0B4D3B]">{item.label}</Link>)}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Link href="/login" className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#0B4D3B] transition hover:bg-[#edf5f0]">Masuk</Link>
          <Link href="/register" className="inline-flex items-center gap-2 rounded-xl bg-[#0B4D3B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#176b55]">Daftar akun <ArrowUpRight size={15}/></Link>
        </div>
        <button type="button" aria-expanded={open} aria-controls="satudesa-mobile-menu" aria-label={open ? "Tutup menu" : "Buka menu"} onClick={() => setOpen(!open)} className="inline-flex size-10 items-center justify-center rounded-xl border border-[#dce8e1] text-[#0B4D3B] transition hover:bg-[#edf5f0] md:hidden">{open ? <X size={19}/> : <Menu size={19}/>}</button>
      </div>
      {open && <div id="satudesa-mobile-menu" className="border-t border-[#e5eee8] bg-white px-4 pb-5 pt-3 shadow-lg md:hidden">
        <nav aria-label="Menu mobile" className="grid gap-1">{items.map((item) => <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 transition hover:bg-[#edf5f0] hover:text-[#0B4D3B]"><span className="block">{item.label}</span><span className="mt-0.5 block text-[11px] font-normal text-slate-400">{item.detail}</span></Link>)}</nav>
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
          <Link href="/login" onClick={() => setOpen(false)} className="rounded-xl border border-[#dce8e1] px-4 py-3 text-center text-sm font-semibold text-[#0B4D3B]">Masuk</Link>
          <Link href="/register" onClick={() => setOpen(false)} className="rounded-xl bg-[#0B4D3B] px-4 py-3 text-center text-sm font-semibold text-white">Daftar akun</Link>
        </div>
      </div>}
    </header>
  );
}
