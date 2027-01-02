"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ClipboardList, House, Pencil, Plus, RefreshCw, Search, Users } from "lucide-react";
import Link from "next/link";
import type { SessionContext } from "@/lib/auth/server";

type Resident = { id: string; full_name: string; nik_masked: string | null; family_number: string | null; gender?: string | null; birth_date?: string | null; address?: string | null; phone?: string | null; resident_status?: string | null };
type Family = { id: string; family_number: string; head_resident_id?: string; address: string; resident_family_members?: { id: string; resident_id: string; relationship: string; is_head: boolean; residents?: { full_name: string; nik_masked: string | null } }[] };
type Event = { id: string; event_type: string; event_date: string; status: string; reference_number: string | null; residents?: { full_name: string; nik_masked: string | null } };

const eventLabels: Record<string,string> = { birth: "Kelahiran", death: "Kematian", move_in: "Penduduk masuk", move_out: "Penduduk keluar", marriage: "Perkawinan", divorce: "Perceraian", correction: "Perubahan data" };

export function PopulationAdministration({ context }: { context: SessionContext }) {
  const [tab, setTab] = useState<"families"|"events">("families");
  const [residents, setResidents] = useState<Resident[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [familyOpen, setFamilyOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [residentOpen, setResidentOpen] = useState(false);
  const [editingResident, setEditingResident] = useState<Resident | null>(null);
  const [editingFamily, setEditingFamily] = useState<Family | null>(null);
  const [refresh, setRefresh] = useState(0);
  const canManageFamilies = ["village_admin","operator"].includes(context.role);
  const canRecordEvents = ["village_admin","village_secretary","operator"].includes(context.role);
  const canVerifyEvents = ["village_admin","village_secretary"].includes(context.role);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/v1/residents").then(r => r.json()),
      fetch("/api/v1/resident-families").then(r => r.json()),
      fetch("/api/v1/resident-events").then(r => r.json()),
    ]).then(([r,f,e]) => {
      if (!active) return;
      setResidents(r.data ?? []); setFamilies(f.data ?? []); setEvents(e.data ?? []);
      if (r.error || f.error || e.error) setNotice(r.error ?? f.error ?? e.error);
    }).catch(() => { if (active) setNotice("Data administrasi kependudukan gagal dimuat."); });
    return () => { active = false; };
  }, [refresh]);

  const filteredFamilies = useMemo(() => families.filter(f => f.family_number.toLowerCase().includes(query.toLowerCase()) ||
    f.resident_family_members?.some(m => m.residents?.full_name.toLowerCase().includes(query.toLowerCase()))), [families, query]);

  async function createResident(form: HTMLFormElement) {
    const data = new FormData(form);
    setBusy(true);
    const response = await fetch("/api/v1/residents", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        nik: data.get("nik"), fullName: data.get("fullName"), familyNumber: data.get("familyNumber") || undefined,
        gender: data.get("gender") || undefined, birthDate: data.get("birthDate") || undefined,
        address: data.get("address") || undefined, phone: data.get("phone") || undefined,
      }) });
    const result = await response.json().catch(() => ({}));
    setBusy(false);
    setNotice(response.ok ? "Data penduduk berhasil ditambahkan." : result.error ?? "Data penduduk gagal disimpan.");
    if (response.ok) { setResidentOpen(false); setRefresh(v => v + 1); form.reset(); }
  }

  async function updateResident(form: HTMLFormElement) {
    if (!editingResident) return;
    const data = new FormData(form);
    setBusy(true);
    const response = await fetch(`/api/v1/residents/${editingResident.id}`, { method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ fullName: data.get("fullName"), gender: data.get("gender") || null,
        birthDate: data.get("birthDate") || null, familyNumber: data.get("familyNumber") || null,
        address: data.get("address") || null, phone: data.get("phone") || null }) });
    const result = await response.json().catch(() => ({}));
    setBusy(false);
    setNotice(response.ok ? "Data penduduk berhasil diperbarui." : result.error ?? "Data penduduk gagal diperbarui.");
    if (response.ok) { setEditingResident(null); setRefresh(v => v + 1); }
  }

  async function createFamily(form: HTMLFormElement) {
    const data = new FormData(form);
    const memberIds = data.getAll("memberId").map(String);
    const relationships = data.getAll("relationship").map(String);
    const headResidentId = String(data.get("headResidentId") ?? "");
    const members = memberIds.map((residentId, i) => ({ residentId, relationship: relationships[i] || (residentId === headResidentId ? "Kepala keluarga" : "Anggota keluarga") }));
    setBusy(true);
    const response = await fetch("/api/v1/resident-families", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ familyNumber: data.get("familyNumber"), headResidentId, address: data.get("address"), members }) });
    const result = await response.json().catch(() => ({}));
    setBusy(false); setNotice(response.ok ? "Kartu keluarga berhasil dicatat." : result.error ?? "Data KK gagal disimpan.");
    if (response.ok) { setFamilyOpen(false); setRefresh(v => v + 1); }
  }

  async function updateFamily(form: HTMLFormElement) {
    if (!editingFamily) return;
    const data = new FormData(form);
    const ids = data.getAll("memberId").map(String);
    const headResidentId = String(data.get("headResidentId") ?? "");
    setBusy(true);
    const response = await fetch(`/api/v1/resident-families/${editingFamily.id}`, { method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ headResidentId, address: data.get("address"), members: ids.map(id=>({residentId:id,relationship:id===headResidentId?"Kepala keluarga":"Anggota keluarga"})) }) });
    const result = await response.json().catch(() => ({}));
    setBusy(false);
    setNotice(response.ok ? "Susunan anggota KK berhasil diperbarui." : result.error ?? "Susunan anggota KK gagal diperbarui.");
    if (response.ok) { setEditingFamily(null); setRefresh(v=>v+1); }
  }

  async function reviewEvent(eventId: string, status: "verified"|"rejected") {
    setBusy(true);
    const response = await fetch(`/api/v1/resident-events/${eventId}`, {method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({status})});
    const result = await response.json().catch(()=>({}));
    setBusy(false);
    setNotice(response.ok ? result.message ?? "Peristiwa berhasil diproses." : result.error ?? "Peristiwa gagal diproses.");
    if (response.ok) setRefresh(v=>v+1);
  }

  async function createEvent(form: HTMLFormElement) {
    const data = new FormData(form);
    setBusy(true);
    const response = await fetch("/api/v1/resident-events", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ residentId: data.get("residentId"), eventType: data.get("eventType"), eventDate: data.get("eventDate"), referenceNumber: data.get("referenceNumber"), notes: data.get("notes") }) });
    const result = await response.json().catch(() => ({}));
    setBusy(false); setNotice(response.ok ? "Peristiwa penduduk berhasil dicatat." : result.error ?? "Peristiwa gagal disimpan.");
    if (response.ok) { setEventOpen(false); setRefresh(v => v + 1); }
  }

  return <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/90 sm:px-7">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Link href="/dashboard" className="rounded-xl border p-2 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" aria-label="Kembali ke dashboard"><ArrowLeft size={18}/></Link><div><p className="text-xs text-slate-500">SatuDesa · Administrasi desa</p><h1 className="text-lg font-bold sm:text-xl">Administrasi Kependudukan</h1></div></div>
        <span className="hidden rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-200 sm:inline">{context.villageName ?? "Desa"}</span>
      </div>
    </header>
    <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-7">
      <section className="rounded-3xl bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-800 p-6 text-white shadow-xl sm:p-8">
        <p className="flex items-center gap-2 text-xs font-semibold text-blue-200"><Users size={15}/> DATA TERPADU WARGA</p>
        <h2 className="mt-3 max-w-2xl text-2xl font-bold sm:text-3xl">Data keluarga dan peristiwa penduduk dalam satu tempat.</h2>
        <p className="mt-2 max-w-2xl text-sm text-blue-100">Kelola kartu keluarga, susunan anggota, serta pencatatan kelahiran, kematian, dan perpindahan dengan pembatasan akses sesuai kewenangan.</p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3"><div className="rounded-2xl border border-white/15 bg-white/10 p-4"><b className="block text-2xl">{residents.length}</b><span className="text-xs text-blue-100">Penduduk termuat</span></div><div className="rounded-2xl border border-white/15 bg-white/10 p-4"><b className="block text-2xl">{families.length}</b><span className="text-xs text-blue-100">Kartu keluarga</span></div><div className="col-span-2 rounded-2xl border border-white/15 bg-white/10 p-4 sm:col-span-1"><b className="block text-2xl">{events.length}</b><span className="text-xs text-blue-100">Peristiwa tercatat</span></div></div>
      </section>
      {notice && <div role="status" className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-100">{notice}</div>}
      <section className="flex flex-wrap items-center justify-between gap-3"><div className="flex rounded-2xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900"><button onClick={() => setTab("families")} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab==="families"?"bg-blue-700 text-white":"text-slate-500"}`}><House className="mr-2 inline" size={15}/> Data KK</button><button onClick={() => setTab("events")} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab==="events"?"bg-blue-700 text-white":"text-slate-500"}`}><ClipboardList className="mr-2 inline" size={15}/> Peristiwa</button></div><button onClick={() => setRefresh(v => v + 1)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"><RefreshCw className="mr-2 inline" size={15}/> Muat ulang</button></section>
      {tab === "families" ? <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div className="relative min-w-52 flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari nomor KK atau nama kepala keluarga..." className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900"/></div>{canManageFamilies && <div className="flex flex-wrap gap-2"><button onClick={() => setResidentOpen(true)} className="rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:bg-slate-900 dark:text-blue-300"><Plus className="mr-1 inline" size={16}/> Tambah penduduk</button><button onClick={() => setFamilyOpen(true)} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"><Plus className="mr-1 inline" size={16}/> Tambah KK</button></div>}</div>
      <div className="grid gap-4 md:grid-cols-2">{filteredFamilies.map(f=><article key={f.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex items-start justify-between"><div><p className="text-xs text-slate-500">Nomor Kartu Keluarga</p><h3 className="mt-1 text-lg font-bold tracking-wide">{f.family_number}</h3></div><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-700 dark:bg-blue-950 dark:text-blue-200">{f.resident_family_members?.length ?? 0} anggota</span></div><div className="mt-4 space-y-2">{f.resident_family_members?.map(m=><div key={m.id} className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2 text-sm dark:border-slate-800"><span className="font-medium">{m.residents?.full_name ?? "Penduduk"}</span><span className="flex items-center gap-2 text-xs text-slate-500">{m.relationship}{m.is_head?" · Kepala keluarga":""}{canManageFamilies && <button type="button" onClick={()=>{const resident=residents.find(r=>r.id===m.resident_id);if(resident)setEditingResident(resident);}} className="rounded-lg p-1.5 text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-slate-800" aria-label="Edit data penduduk"><Pencil size={14}/></button>}</span></div>)}</div><div className="mt-4 flex items-center justify-between gap-2"><p className="text-xs text-slate-500">{f.address || "Alamat belum dicatat"}</p>{canManageFamilies && <button type="button" onClick={()=>setEditingFamily(f)} className="rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 dark:hover:bg-slate-800">Ubah anggota</button>}</div></article>)}</div>{filteredFamilies.length===0&&<div className="rounded-2xl border border-dashed p-10 text-center text-sm text-slate-500">Belum ada data KK yang cocok.</div>}</section> : <section className="space-y-3"><div className="flex justify-end">{canRecordEvents && <button onClick={() => setEventOpen(true)} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white"><Plus className="mr-1 inline" size={16}/> Catat peristiwa</button>}</div>{events.map(e=><article key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><div><b>{eventLabels[e.event_type] ?? e.event_type}</b><p className="mt-1 text-sm text-slate-500">{e.residents?.full_name ?? "Penduduk"} · {e.event_date}</p></div><div className="flex items-center gap-2"><span className="rounded-full bg-slate-100 px-3 py-1 text-xs dark:bg-slate-800">{e.status}</span>{canVerifyEvents && e.status==="recorded" && <><button disabled={busy} onClick={()=>void reviewEvent(e.id,"verified")} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Verifikasi</button><button disabled={busy} onClick={()=>void reviewEvent(e.id,"rejected")} className="rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50">Tolak</button></>}</div></article>)}{events.length===0&&<div className="rounded-2xl border border-dashed p-10 text-center text-sm text-slate-500">Belum ada peristiwa penduduk.</div>}</section>}
    </main>
    {editingFamily && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"><form onSubmit={e=>{e.preventDefault();void updateFamily(e.currentTarget);}} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-900"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold text-blue-600">PEMUTAKHIRAN KARTU KELUARGA</p><h3 className="text-lg font-bold">Ubah Anggota KK</h3><p className="text-xs text-slate-500">Nomor KK: {editingFamily.family_number}</p></div><button type="button" onClick={()=>setEditingFamily(null)} className="rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">Tutup</button></div><label className="mt-4 block text-xs font-semibold">Kepala keluarga<select name="headResidentId" required defaultValue={editingFamily.head_resident_id ?? editingFamily.resident_family_members?.find(m=>m.is_head)?.resident_id ?? ""} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950">{residents.map(r=><option key={r.id} value={r.id}>{r.full_name} · {r.nik_masked}</option>)}</select></label><label className="mt-3 block text-xs font-semibold">Anggota keluarga<select name="memberId" multiple required defaultValue={editingFamily.resident_family_members?.map(m=>m.resident_id) ?? []} className="mt-1 min-h-40 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950">{residents.map(r=><option key={r.id} value={r.id}>{r.full_name} · {r.nik_masked}</option>)}</select><span className="mt-1 block text-[11px] font-normal text-slate-500">Pilih ulang seluruh anggota, termasuk kepala keluarga. Gunakan Ctrl/Command untuk memilih beberapa warga.</span></label><label className="mt-3 block text-xs font-semibold">Alamat<input name="address" maxLength={500} defaultValue={editingFamily.address ?? ""} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><button disabled={busy} className="mt-5 w-full rounded-xl bg-blue-700 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?"Menyimpan...":"Simpan susunan KK"}</button></form></div>}
    {editingResident && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"><form onSubmit={e=>{e.preventDefault();void updateResident(e.currentTarget);}} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-900"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold text-blue-600">PEMUTAKHIRAN DATA</p><h3 className="text-lg font-bold">Edit Data Penduduk</h3><p className="text-xs text-slate-500">NIK: {editingResident.nik_masked ?? "Tidak tersedia"} (tidak dapat diubah dari formulir ini)</p></div><button type="button" onClick={()=>setEditingResident(null)} className="rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">Tutup</button></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold sm:col-span-2">Nama lengkap<input name="fullName" required minLength={2} maxLength={160} defaultValue={editingResident.full_name} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><label className="text-xs font-semibold">Jenis kelamin<select name="gender" defaultValue={editingResident.gender ?? ""} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"><option value="">Belum diisi</option><option value="male">Laki-laki</option><option value="female">Perempuan</option></select></label><label className="text-xs font-semibold">Tanggal lahir<input name="birthDate" type="date" defaultValue={editingResident.birth_date ?? ""} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><label className="text-xs font-semibold sm:col-span-2">Nomor KK<input name="familyNumber" inputMode="numeric" pattern="[0-9]{16}" maxLength={16} defaultValue={editingResident.family_number ?? ""} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><label className="text-xs font-semibold sm:col-span-2">Alamat<input name="address" maxLength={500} defaultValue={editingResident.address ?? ""} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><label className="text-xs font-semibold sm:col-span-2">Nomor telepon<input name="phone" type="tel" maxLength={30} defaultValue={editingResident.phone ?? ""} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label></div><button disabled={busy} className="mt-5 w-full rounded-xl bg-blue-700 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?"Menyimpan...":"Simpan perubahan"}</button></form></div>}
    {residentOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"><form onSubmit={e=>{e.preventDefault();void createResident(e.currentTarget);}} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-900"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold text-blue-600">REGISTRASI WARGA</p><h3 className="text-lg font-bold">Tambah Data Penduduk</h3></div><button type="button" onClick={()=>setResidentOpen(false)} className="rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">Tutup</button></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold sm:col-span-2">NIK (16 digit)<input name="nik" inputMode="numeric" pattern="[0-9]{16}" minLength={16} maxLength={16} required autoComplete="off" className="mt-1 w-full rounded-xl border p-3 text-sm tracking-widest dark:border-slate-700 dark:bg-slate-950" placeholder="Masukkan 16 digit NIK"/></label><label className="text-xs font-semibold sm:col-span-2">Nama lengkap<input name="fullName" required minLength={2} maxLength={160} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><label className="text-xs font-semibold">Jenis kelamin<select name="gender" className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"><option value="">Pilih</option><option value="male">Laki-laki</option><option value="female">Perempuan</option></select></label><label className="text-xs font-semibold">Tanggal lahir<input name="birthDate" type="date" className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><label className="text-xs font-semibold sm:col-span-2">Nomor KK (opsional)<input name="familyNumber" inputMode="numeric" pattern="[0-9]{16}" maxLength={16} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950" placeholder="16 digit nomor KK"/></label><label className="text-xs font-semibold sm:col-span-2">Alamat<input name="address" maxLength={500} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><label className="text-xs font-semibold sm:col-span-2">Nomor telepon<input name="phone" type="tel" maxLength={30} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label></div><p className="mt-3 text-xs text-slate-500">NIK disimpan menggunakan mekanisme hash dan enkripsi yang telah tersedia pada sistem SatuDesa.</p><button disabled={busy} className="mt-5 w-full rounded-xl bg-blue-700 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?"Menyimpan...":"Simpan penduduk"}</button></form></div>}
    {familyOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"><form onSubmit={e=>{e.preventDefault();void createFamily(e.currentTarget);}} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-900"><div className="flex justify-between"><h3 className="text-lg font-bold">Tambah Kartu Keluarga</h3><button type="button" onClick={()=>setFamilyOpen(false)}>Tutup</button></div><label className="mt-4 block text-xs font-semibold">Nomor KK<input name="familyNumber" required minLength={8} maxLength={30} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><label className="mt-3 block text-xs font-semibold">Kepala keluarga<select name="headResidentId" required className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950">{residents.map(r=><option key={r.id} value={r.id}>{r.full_name} · {r.nik_masked}</option>)}</select></label><label className="mt-3 block text-xs font-semibold">Anggota keluarga<select name="memberId" multiple required className="mt-1 min-h-36 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950">{residents.map(r=><option key={r.id} value={r.id}>{r.full_name} · {r.nik_masked}</option>)}</select><span className="mt-1 block text-[11px] font-normal text-slate-500">Pilih kepala keluarga dan seluruh anggota. Gunakan Ctrl/Command untuk memilih lebih dari satu.</span></label><label className="mt-3 block text-xs font-semibold">Alamat<input name="address" maxLength={500} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><button disabled={busy} className="mt-5 w-full rounded-xl bg-blue-700 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?"Menyimpan...":"Simpan KK"}</button></form></div>}
    {eventOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"><form onSubmit={e=>{e.preventDefault();void createEvent(e.currentTarget);}} className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-900"><div className="flex justify-between"><h3 className="text-lg font-bold">Catat Peristiwa Penduduk</h3><button type="button" onClick={()=>setEventOpen(false)}>Tutup</button></div><label className="mt-4 block text-xs font-semibold">Penduduk<select name="residentId" required className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950">{residents.map(r=><option key={r.id} value={r.id}>{r.full_name} · {r.nik_masked}</option>)}</select></label><label className="mt-3 block text-xs font-semibold">Jenis peristiwa<select name="eventType" className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950">{Object.entries(eventLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><label className="mt-3 block text-xs font-semibold">Tanggal<input name="eventDate" type="date" required defaultValue={new Date().toISOString().slice(0,10)} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><label className="mt-3 block text-xs font-semibold">Nomor dokumen pendukung<input name="referenceNumber" maxLength={80} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><label className="mt-3 block text-xs font-semibold">Catatan<textarea name="notes" maxLength={1000} className="mt-1 w-full rounded-xl border p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/></label><button disabled={busy} className="mt-5 w-full rounded-xl bg-blue-700 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?"Menyimpan...":"Simpan peristiwa"}</button></form></div>}
  </div>;
}
