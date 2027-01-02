"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight, Bell, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, CircleHelp,
  ClipboardList, FileText, Grid2X2, HandHeart, Home, MapPin, MessageCircle,
  Newspaper, Search, Send, ShieldCheck, ShoppingBag, Sparkles, UserRound, Wallet, X, Sun, Moon,
  BellRing, CalendarRange, ChartNoAxesColumnIncreasing, FilePlus2, Headphones, Info, Megaphone,
} from "lucide-react";
import type { SessionContext } from "@/lib/auth/server";
import { SatuDesaLogo } from "@/components/brand/satudesa-logo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import "./citizen-portal.css";

type Service = { id: string; code: string; name: string; description: string; requirements: string[]; estimated_days: number; fee_amount: number };
type News = { id: string; title: string; slug: string; excerpt: string | null; cover_image_url: string | null; category: string; published_at: string; views_count: number; is_featured: boolean };
type RequestRow = { id: string; service_type: string; subject: string; status: string; created_at: string };
type Announcement = { id: string; title: string; summary: string | null; body: string; published_at: string | null; status: string };
type CitizenNotification = { id: string; title: string; message: string; is_read: boolean; created_at: string };
type Tab = "home" | "services" | "activity" | "news" | "profile";
type Modal = "request" | "complaint" | null;

const serviceIcons = [FileText, ClipboardList, Wallet, ShieldCheck, HandHeart, CircleHelp];
const statusLabel: Record<string, string> = { submitted: "Diajukan", in_review: "Sedang diperiksa", needs_revision: "Perlu dilengkapi", approved: "Disetujui", rejected: "Ditolak", completed: "Selesai", in_progress: "Diproses" };

export function CitizenPortal({ context }: { context: SessionContext }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("home");
  const [heroSlide, setHeroSlide] = useState(0);
  const [darkMode, setDarkMode] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [news, setNews] = useState<News[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<CitizenNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [selectedService, setSelectedService] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        setDarkMode(window.localStorage.getItem("satudesa-citizen-theme") === "dark");
      } catch {
        setDarkMode(false);
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.citizenTheme = darkMode ? "dark" : "light";
    try {
      window.localStorage.setItem("satudesa-citizen-theme", darkMode ? "dark" : "light");
    } catch {
      // Theme still works for the current session when storage is unavailable.
    }
    return () => {
      delete document.documentElement.dataset.citizenTheme;
    };
  }, [darkMode]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/v1/services").then(r => r.json()),
      fetch("/api/v1/news").then(r => r.json()),
      fetch("/api/v1/requests").then(r => r.json()),
      fetch("/api/v1/announcements").then(r => r.json()),
      fetch("/api/v1/notifications").then(r => r.json()),
    ]).then(([serviceData, newsData, requestData, announcementData, notificationData]) => {
      if (!active) return;
      setServices(serviceData.data ?? []);
      setNews(newsData.data ?? []);
      setRequests(requestData.data ?? []);
      setAnnouncements(announcementData.data ?? []);
      setNotifications(notificationData.data ?? []);
      setUnreadCount(notificationData.unreadCount ?? 0);
    }).catch(() => {
      if (active) setNotice("Sebagian informasi belum dapat dimuat. Silakan muat ulang halaman.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshKey]);

  const filteredServices = useMemo(() => services.filter(service =>
    (service.name + " " + service.description).toLowerCase().includes(query.toLowerCase())
  ), [services, query]);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    const response = await fetch("/api/v1/requests", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ serviceCatalogId: form.get("serviceCatalogId"), subject: form.get("subject"), description: form.get("description") }),
    });
    const result = await response.json().catch(() => ({}));
    setSubmitting(false);
    if (!response.ok) { setNotice(result.error ?? "Permohonan belum berhasil dikirim."); return; }
    setModal(null); setNotice("Permohonan berhasil dikirim. Pantau perkembangannya di menu Aktivitas.");
    setTab("activity"); setRefreshKey(value => value + 1);
  }

  async function submitComplaint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    const response = await fetch("/api/v1/complaints", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ subject: form.get("subject"), category: form.get("category"), description: form.get("description") }),
    });
    const result = await response.json().catch(() => ({}));
    setSubmitting(false);
    if (!response.ok) { setNotice(result.error ?? "Pengaduan belum berhasil dikirim."); return; }
    setModal(null); setNotice("Pengaduan berhasil dikirim ke pemerintah desa.");
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const greeting = context.fullName.split(" ")[0] || "Warga";
  const latestNews = news.slice(0, 3);
  const navItems: { id: Tab; label: string; icon: typeof Home }[] = [
    { id: "home", label: "Beranda", icon: Home },
    { id: "services", label: "Layanan", icon: Grid2X2 },
    { id: "activity", label: "Aktivitas", icon: ClipboardList },
    { id: "news", label: "Berita", icon: Newspaper },
    { id: "profile", label: "Profil", icon: UserRound },
  ];

  return <div className="citizen-portal" data-theme={darkMode ? "dark" : "light"}>
    <header className="cp-header">
      <Link href="/citizen" aria-label="Beranda Portal Masyarakat"><SatuDesaLogo markClassName="h-9 w-9" /></Link>
      <div className="cp-header-actions">
        <Link href="/ekonomi-desa" className="cp-icon-button" aria-label="Ekonomi dan produk desa" title="Ekonomi dan produk desa"><ShoppingBag size={18}/></Link>
        <button className="cp-icon-button cp-notification-trigger" type="button" aria-label={`Notifikasi, ${unreadCount} belum dibaca`} title="Notifikasi" onClick={() => setNotificationOpen(true)}><Bell size={18}/>{unreadCount > 0 && <span className="cp-notification-count">{unreadCount > 9 ? "9+" : unreadCount}</span>}</button>
        <button className="cp-icon-button" type="button" aria-label="Bantuan" title="Bantuan" onClick={() => setNotice("Butuh bantuan? Gunakan menu Pengaduan Masyarakat untuk menghubungi perangkat desa.")}><CircleHelp size={18}/></button>
        <button className="cp-icon-button" type="button" aria-label={darkMode ? "Aktifkan mode terang" : "Aktifkan mode gelap"} title={darkMode ? "Mode terang" : "Mode gelap"} aria-pressed={darkMode} onClick={() => setDarkMode(value => !value)}>{darkMode ? <Sun size={18}/> : <Moon size={18}/>}</button>
      </div>
    </header>

    <main className="cp-main">
      {tab === "home" && <>
        <section className="cp-welcome cp-welcome-slider" aria-roledescription="carousel" aria-label="Informasi Portal Masyarakat">
          <div className="cp-welcome-copy" key={heroSlide}>
            {heroSlide === 0 ? <>
              <span className="cp-eyebrow"><Sparkles size={13}/> Portal layanan warga</span>
              <h1>Selamat datang,<br/><strong>{greeting}!</strong></h1>
              <p>Urus kebutuhan desa lebih mudah, dari mana saja.</p>
            </> : heroSlide === 1 ? <>
              <span className="cp-eyebrow"><Newspaper size={13}/> Kabar desa</span>
              <h1>Informasi desa<br/><strong>lebih dekat.</strong></h1>
              <p>Baca berita dan pengumuman terbaru dari desa Anda.</p>
            </> : <>
              <span className="cp-eyebrow"><ClipboardList size={13}/> Layanan warga</span>
              <h1>Pantau layanan<br/><strong>lebih mudah.</strong></h1>
              <p>Ajukan kebutuhan administrasi dan cek perkembangannya.</p>
            </>}
          </div>
          <div className="cp-village-art"><img src="/images/citizen-village-building.svg" alt="Gedung balai desa" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 52%" }}/></div>
          <div className="cp-hero-controls">
            <button type="button" aria-label="Slide sebelumnya" onClick={() => setHeroSlide(value => (value + 2) % 3)}><ChevronLeft size={15}/></button>
            <div className="cp-hero-dots" aria-label={`Slide ${heroSlide + 1} dari 3`}>
              {[0,1,2].map(index => <button key={index} type="button" aria-label={`Buka slide ${index + 1}`} aria-current={heroSlide === index ? "true" : undefined} onClick={() => setHeroSlide(index)} />)}
            </div>
            <button type="button" aria-label="Slide berikutnya" onClick={() => setHeroSlide(value => (value + 1) % 3)}><ChevronRight size={15}/></button>
          </div>
        </section>

        <button className="cp-primary-banner" onClick={() => { setSelectedService(services[0]?.id ?? ""); setModal("request"); }}>
          <span className="cp-banner-icon"><FileText size={25}/></span>
          <span><b>Ajukan layanan desa</b><small>Mulai permohonan surat dan administrasi</small></span>
          <span className="cp-banner-arrow"><ArrowRight size={19}/></span>
        </button>

        <section className="cp-section cp-all-menu">
          <div className="cp-section-heading"><div><span className="cp-kicker">Jelajahi SatuDesa</span><h2>Menu Portal Masyarakat</h2></div></div>
          <div className="cp-service-grid cp-portal-menu-grid">
            <button className="cp-service-tile cp-tone-0" onClick={() => setTab("home")}><span><Home size={22}/></span><b>Beranda</b></button>
            <button className="cp-service-tile cp-tone-1" onClick={() => setTab("services")}><span><Grid2X2 size={22}/></span><b>Layanan Administrasi</b></button>
            <button className="cp-service-tile cp-tone-2" onClick={() => { setSelectedService(services[0]?.id ?? ""); setModal("request"); }}><span><FilePlus2 size={22}/></span><b>Pengajuan Surat</b></button>
            <button className="cp-service-tile cp-tone-3" onClick={() => setTab("activity")}><span><ClipboardList size={22}/></span><b>Riwayat Permohonan</b></button>
            <button className="cp-service-tile cp-tone-4" onClick={() => setModal("complaint")}><span><MessageCircle size={22}/></span><b>Pengaduan Masyarakat</b></button>
            <button className="cp-service-tile cp-tone-5" onClick={() => setModal("complaint")}><span><HandHeart size={22}/></span><b>Aspirasi Warga</b></button>
            <button className="cp-service-tile cp-tone-0" onClick={() => setTab("news")}><span><Newspaper size={22}/></span><b>Berita Desa</b></button>
            <button className="cp-service-tile cp-tone-1" onClick={() => setNotice(announcements[0]?.title ? announcements[0].title + ": " + (announcements[0].summary ?? announcements[0].body) : "Belum ada pengumuman desa terbaru.")}><span><Megaphone size={22}/></span><b>Pengumuman Desa</b></button>
            <button className="cp-service-tile cp-tone-2" onClick={() => setNotice("Agenda kegiatan desa akan ditampilkan setelah data agenda tersedia.")}><span><CalendarRange size={22}/></span><b>Agenda Kegiatan</b></button>
            <button className="cp-service-tile cp-tone-3" onClick={() => setNotice("Informasi transparansi APBDes akan ditampilkan setelah data anggaran publik tersedia.")}><span><ChartNoAxesColumnIncreasing size={22}/></span><b>Transparansi APBDes</b></button>
            <button className="cp-service-tile cp-tone-4" onClick={() => setNotice("Informasi desa: " + (context.villageName ?? "Desa belum ditentukan"))}><span><Info size={22}/></span><b>Informasi Desa</b></button>
            <button className="cp-service-tile cp-tone-5" onClick={() => setNotificationOpen(true)}><span><BellRing size={22}/></span><b>Notifikasi</b></button>
            <button className="cp-service-tile cp-tone-0" onClick={() => setTab("profile")}><span><UserRound size={22}/></span><b>Profil Saya</b></button>
            <button className="cp-service-tile cp-tone-1" onClick={() => setNotice("Untuk bantuan, silakan kirim pesan melalui Pengaduan Masyarakat.")}><span><Headphones size={22}/></span><b>Bantuan</b></button>
            <Link href="/pelayanan-digital" className="cp-service-tile cp-tone-2"><span><FileText size={22}/></span><b>Tracking Surat</b></Link>
          </div>
        </section>

        <section className="cp-section cp-activity-preview">
          <div className="cp-section-heading"><div><span className="cp-kicker">Pantau pengajuan</span><h2>Status layanan</h2></div><button onClick={() => setTab("activity")}>Lihat semua <ChevronRight size={15}/></button></div>
          {requests.length ? requests.slice(0, 2).map(item => <div className="cp-request-row" key={item.id}><span className="cp-request-symbol"><FileText size={18}/></span><div><b>{item.subject}</b><small>{item.service_type}</small></div><span className={`cp-status cp-status-${item.status}`}>{statusLabel[item.status] ?? item.status}</span></div>) : <div className="cp-empty"><ClipboardList size={24}/><b>Belum ada permohonan</b><span>Pengajuan layanan Anda akan tampil di sini.</span></div>}
        </section>

        {announcements.length > 0 && <section className="cp-announcement"><span><CalendarDays size={18}/></span><div><b>Informasi desa</b><p>{announcements[0].title}</p><small>{announcements[0].summary ?? announcements[0].body}</small></div></section>}

        <section className="cp-section">
          <div className="cp-section-heading"><div><span className="cp-kicker">Kabar terbaru</span><h2>Berita desa</h2></div><button onClick={() => setTab("news")}>Lihat semua <ChevronRight size={15}/></button></div>
          <NewsList items={latestNews} loading={loading}/>
        </section>
      </>}

      {tab === "services" && <section className="cp-page-section">
        <span className="cp-kicker">Pusat pelayanan</span><h1>Semua layanan</h1><p className="cp-page-intro">Pilih layanan yang Anda butuhkan. Persyaratan dan estimasi waktu mengikuti katalog resmi desa.</p>
        <label className="cp-search"><Search size={17}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari layanan desa..."/></label>
        <div className="cp-service-list">{filteredServices.map((service, index) => { const Icon = serviceIcons[index % serviceIcons.length]; return <button key={service.id} className="cp-service-list-item" onClick={() => { setSelectedService(service.id); setModal("request"); }}><span className={`cp-service-list-icon cp-tone-${index % 6}`}><Icon size={21}/></span><span><b>{service.name}</b><small>{service.description || "Layanan administrasi desa"}</small><em>{service.estimated_days} hari kerja · {service.fee_amount ? `Rp ${service.fee_amount.toLocaleString("id-ID")}` : "Gratis"}</em></span><ChevronRight size={18}/></button>; })}</div>
        {!loading && filteredServices.length === 0 && <div className="cp-empty"><Grid2X2 size={25}/><b>Layanan tidak ditemukan</b><span>Coba kata kunci lain atau hubungi kantor desa.</span></div>}
      </section>}

      {tab === "activity" && <section className="cp-page-section">
        <span className="cp-kicker">Riwayat Anda</span><h1>Aktivitas layanan</h1><p className="cp-page-intro">Pantau status permohonan yang Anda kirim ke pemerintah desa.</p>
        <div className="cp-activity-list">{requests.map(item => <article className="cp-activity-card" key={item.id}><div className="cp-activity-card-top"><span><FileText size={18}/></span><time>{new Date(item.created_at).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"})}</time></div><h3>{item.subject}</h3><p>{item.service_type}</p><span className={`cp-status cp-status-${item.status}`}>{statusLabel[item.status] ?? item.status}</span></article>)}</div>
        {!loading && requests.length === 0 && <div className="cp-empty"><ClipboardList size={25}/><b>Belum ada aktivitas</b><span>Permohonan layanan yang Anda ajukan akan tercatat di sini.</span><button onClick={() => setTab("services")}>Jelajahi layanan</button></div>}
        <button className="cp-outline-action" onClick={() => setModal("complaint")}><MessageCircle size={17}/> Sampaikan pengaduan</button>
      </section>}

      {tab === "news" && <section className="cp-page-section">
        <span className="cp-kicker">Informasi dan kabar</span><h1>Berita desa</h1><p className="cp-page-intro">Informasi terbaru dari desa dan SatuDesa, terhubung langsung dengan pusat berita.</p>
        <NewsList items={news} loading={loading}/>
        <Link href="/berita" className="cp-all-news-link">Buka pusat berita SatuDesa <ArrowRight size={16}/></Link>
      </section>}

      {tab === "profile" && <section className="cp-page-section">
        <span className="cp-kicker">Akun warga</span><h1>Profil saya</h1><div className="cp-profile-card"><div className="cp-avatar">{context.fullName.slice(0,1).toUpperCase()}</div><div className="cp-profile-identity"><b>{context.fullName}</b><span>{context.email}</span><small className="cp-village-indicator"><MapPin size={13}/><span>Terdaftar di {context.villageName ?? "Desa belum dipilih"}</span></small></div></div>
        <div className="cp-profile-links"><div><ShieldCheck size={19}/><span>Keamanan akun</span><ChevronRight size={17}/></div><div><CircleHelp size={19}/><span>Bantuan layanan</span><ChevronRight size={17}/></div></div>
        <button className="cp-logout" onClick={logout}>Keluar dari akun</button>
      </section>}
    </main>

    <nav className="cp-bottom-nav" aria-label="Navigasi portal masyarakat">
      {navItems.map(item => { const Icon = item.icon; return <button key={item.id} className={tab === item.id ? "is-active" : ""} onClick={() => { setTab(item.id); setQuery(""); }}><Icon size={20}/><span>{item.label}</span></button>; })}
    </nav>


    <Dialog open={notificationOpen} onOpenChange={setNotificationOpen}>
      <DialogContent className="cp-dialog">
        <DialogHeader><DialogTitle>Notifikasi</DialogTitle><DialogDescription>Informasi terbaru terkait layanan dan akun Anda.</DialogDescription></DialogHeader>
        <div className="cp-notification-list">
          {notifications.length ? notifications.map(item => <article key={item.id} className={`cp-notification-item ${item.is_read ? "is-read" : "is-unread"}`}>
            <span className="cp-notification-symbol"><BellRing size={17}/></span>
            <div><b>{item.title}</b><p>{item.message}</p><time>{new Date(item.created_at).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"})}</time></div>
          </article>) : <div className="cp-empty"><Bell size={24}/><b>Belum ada notifikasi</b><span>Pembaruan layanan Anda akan muncul di sini.</span></div>}
        </div>
        {unreadCount > 0 && <Button type="button" className="w-full" onClick={async () => {
          const response = await fetch("/api/v1/notifications", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ markAllRead: true }) });
          if (!response.ok) { setNotice("Notifikasi belum berhasil diperbarui."); return; }
          setNotifications(items => items.map(item => ({ ...item, is_read: true })));
          setUnreadCount(0);
        }}>Tandai semua sudah dibaca</Button>}
      </DialogContent>
    </Dialog>
    <Dialog open={modal === "request"} onOpenChange={open => !open && setModal(null)}>
      <DialogContent className="cp-dialog">
        <DialogHeader><DialogTitle>Ajukan layanan desa</DialogTitle><DialogDescription>Isi kebutuhan Anda. Permohonan akan diteruskan ke petugas desa.</DialogDescription></DialogHeader>
        <form className="cp-form" onSubmit={submitRequest}>
          <label>Jenis layanan<select name="serviceCatalogId" required value={selectedService} onChange={event => setSelectedService(event.target.value)}><option value="">Pilih layanan</option>{services.map(service => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
          <label>Judul permohonan<input name="subject" required minLength={3} maxLength={160} placeholder="Contoh: Permohonan surat pengantar"/></label>
          <label>Keterangan<textarea name="description" rows={4} maxLength={4000} placeholder="Jelaskan kebutuhan atau informasi tambahan..."/></label>
          <Button type="submit" disabled={submitting || !services.length} className="w-full">{submitting ? "Mengirim..." : "Kirim permohonan"} <Send size={16}/></Button>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog open={modal === "complaint"} onOpenChange={open => !open && setModal(null)}>
      <DialogContent className="cp-dialog">
        <DialogHeader><DialogTitle>Kirim pengaduan</DialogTitle><DialogDescription>Sampaikan masukan atau kendala kepada pemerintah desa.</DialogDescription></DialogHeader>
        <form className="cp-form" onSubmit={submitComplaint}>
          <label>Subjek pengaduan<input name="subject" required minLength={4} maxLength={160} placeholder="Ringkas masalah yang dialami"/></label>
          <label>Kategori<select name="category"><option value="Layanan publik">Layanan publik</option><option value="Infrastruktur">Infrastruktur</option><option value="Administrasi">Administrasi</option><option value="Lainnya">Lainnya</option></select></label>
          <label>Detail pengaduan<textarea name="description" required minLength={10} maxLength={4000} rows={4} placeholder="Ceritakan detail pengaduan..."/></label>
          <Button type="submit" disabled={submitting} className="w-full">{submitting ? "Mengirim..." : "Kirim pengaduan"} <Send size={16}/></Button>
        </form>
      </DialogContent>
    </Dialog>
    {notice && <div className="cp-toast" role="status"><CheckCircle2 size={17}/><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Tutup"><X size={16}/></button></div>}
  </div>;
}

function NewsList({ items, loading }: { items: News[]; loading: boolean }) {
  if (loading && !items.length) return <div className="cp-news-skeleton"><i/><i/><i/></div>;
  if (!items.length) return <div className="cp-empty"><Newspaper size={25}/><b>Belum ada berita terbaru</b><span>Berita yang diterbitkan akan muncul di sini.</span></div>;
  return <div className="cp-news-list">{items.map(item => <Link href={`/berita/${item.slug}`} className="cp-news-item" key={item.id}>
    {item.cover_image_url ? <img src={item.cover_image_url} alt="" loading="lazy"/> : <div className="cp-news-placeholder"><Newspaper size={25}/></div>}
    <span className="cp-news-copy"><small>{item.category || "Berita desa"} · {new Date(item.published_at).toLocaleDateString("id-ID",{day:"numeric",month:"short"})}</small><b>{item.title}</b><em>{item.excerpt}</em><strong>Baca selengkapnya <ArrowRight size={13}/></strong></span>
  </Link>)}</div>;
}
