import Link from "next/link";
import {
  ArrowRight,
  Building2,
  FileCheck2,
  Landmark,
  ShieldCheck,
  Users,
} from "lucide-react";

const features = [
  {
    icon: Users,
    title: "Data Kependudukan",
    description: "Kelola data penduduk, keluarga, dan wilayah secara terstruktur.",
  },
  {
    icon: FileCheck2,
    title: "Administrasi Digital",
    description: "Permohonan surat, verifikasi, persetujuan, dan arsip dalam satu alur.",
  },
  {
    icon: Landmark,
    title: "Tata Kelola Desa",
    description: "Pantau program, aset, anggaran, dan transparansi pemerintahan desa.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-hidden">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-blue-700 text-white shadow-lg shadow-blue-900/15">
            <Building2 size={23} />
          </span>
          <span>
            <span className="block text-lg font-bold tracking-tight">SatuDesa</span>
            <span className="block text-xs text-slate-500">Digital Village Platform</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
          <a href="#fitur" className="transition hover:text-blue-700">Fitur</a>
          <a href="#tentang" className="transition hover:text-blue-700">Tentang</a>
          <a href="#keamanan" className="transition hover:text-blue-700">Keamanan</a>
        </nav>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-900/15 transition hover:bg-blue-800"
        >
          Masuk aplikasi <ArrowRight size={16} />
        </Link>
      </header>

      <section id="tentang" className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-24 pt-16 lg:grid-cols-[1.08fr_.92fr] lg:px-8 lg:pb-32 lg:pt-24">
        <div className="relative z-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800">
            <span className="size-2 rounded-full bg-emerald-500" />
            Satu platform untuk desa yang lebih maju
          </div>
          <h1 className="max-w-3xl text-4xl font-bold leading-[1.12] tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
            Pelayanan desa lebih <span className="text-blue-700">mudah,</span> tata kelola lebih <span className="text-blue-700">terarah.</span>
          </h1>
          <p className="mt-7 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">
            SatuDesa menghubungkan administrasi pemerintahan, data desa, dan pelayanan masyarakat dalam satu platform digital yang aman dan terintegrasi.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/login" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-800">
              Mulai gunakan SatuDesa <ArrowRight size={17} />
            </Link>
            <a href="#fitur" className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 transition hover:border-blue-200 hover:text-blue-700">
              Jelajahi fitur
            </a>
          </div>
          <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-2"><ShieldCheck size={15} className="text-emerald-600" /> Akses berbasis peran</span>
            <span className="inline-flex items-center gap-2"><Building2 size={15} className="text-blue-700" /> Multi-desa</span>
            <span className="inline-flex items-center gap-2"><Users size={15} className="text-blue-700" /> Portal masyarakat</span>
          </div>
        </div>

        <div className="relative">
          <div className="absolute -inset-8 rounded-[2.5rem] bg-gradient-to-br from-blue-100 via-sky-50 to-indigo-100 blur-2xl" />
          <div className="relative rounded-[2rem] border border-white bg-white p-4 shadow-2xl shadow-blue-950/10 sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-semibold text-slate-500">RINGKASAN DESA</p>
                <p className="mt-1 text-lg font-bold text-slate-900">Dashboard pemerintahan</p>
              </div>
              <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">Sistem aktif</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {[
                ["Penduduk", "4.286", "Total terdata"],
                ["Keluarga", "1.248", "Kepala keluarga"],
                ["Surat masuk", "36", "Perlu diproses"],
                ["Pengaduan", "08", "Perlu tindak lanjut"],
              ].map(([label, value, note]) => (
                <div key={label} className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                  <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{note}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-2xl bg-blue-700 p-5 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-blue-100">Pelayanan masyarakat</p>
                  <p className="mt-1 text-lg font-semibold">Semua layanan terhubung</p>
                </div>
                <FileCheck2 size={28} className="text-blue-100" />
              </div>
              <div className="mt-5 h-2 overflow-hidden rounded-full bg-blue-500">
                <div className="h-full w-3/4 rounded-full bg-white" />
              </div>
              <p className="mt-2 text-[11px] text-blue-100">Ilustrasi tampilan — bukan data operasional.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="fitur" className="border-y border-slate-200/80 bg-white py-20">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">Ekosistem SatuDesa</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Fondasi digital untuk seluruh kebutuhan desa.</h2>
            <p className="mt-4 leading-7 text-slate-600">Modul dirancang saling terhubung agar perangkat desa dan masyarakat memperoleh pengalaman layanan yang konsisten.</p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {features.map(({ icon: Icon, title, description }) => (
              <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-950/5">
                <span className="flex size-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Icon size={23} /></span>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="keamanan" className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
        <div className="flex flex-col gap-5 rounded-3xl bg-slate-950 p-8 text-white md:flex-row md:items-center md:justify-between md:p-12">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-blue-300">Aman sejak fondasi</p>
            <h2 className="mt-3 text-2xl font-bold sm:text-3xl">Data desa dikelola dengan kontrol akses yang jelas.</h2>
            <p className="mt-3 text-sm leading-7 text-slate-300">Pemisahan tenant, izin berbasis peran, dan pencatatan aktivitas menjadi bagian dari rancangan inti SatuDesa.</p>
          </div>
          <ShieldCheck size={54} className="shrink-0 text-blue-300" />
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-7 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <span>© {new Date().getFullYear()} SatuDesa. Platform Digital Pemerintahan Desa.</span>
          <span>Dibangun untuk pelayanan publik yang lebih baik.</span>
        </div>
      </footer>
    </main>
  );
}
