import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSessionContext } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Konfigurasi database server belum lengkap.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function GET() {
  const context = await getSessionContext();
  if (!context?.villageId || !["village_admin", "village_head"].includes(context.role)) {
    return NextResponse.json({ error: "Akses hanya untuk administrator atau kepala desa." }, { status: 403 });
  }
  const { data, error } = await serviceClient().from("villages").select("id,name,bmkg_adm4").eq("id", context.villageId).maybeSingle();
  if (error?.code === "42703") return NextResponse.json({ error: "Migrasi SatuDesa Weather belum diterapkan di database." }, { status: 503 });\n  if (error) return NextResponse.json({ error: "Gagal membaca pengaturan wilayah." }, { status: 500 });
  return NextResponse.json({ villageId: data?.id ?? null, villageName: data?.name ?? null, adm4: data?.bmkg_adm4 ?? "" });
}

export async function POST(request: Request) {
  const context = await getSessionContext();
  if (!context?.villageId || !["village_admin", "village_head"].includes(context.role)) {
    return NextResponse.json({ error: "Akses hanya untuk administrator atau kepala desa." }, { status: 403 });
  }
  let body: { adm4?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 }); }
  const adm4 = typeof body.adm4 === "string" ? body.adm4.trim() : "";
  if (adm4 && !/^\d{13}$/.test(adm4)) return NextResponse.json({ error: "Kode ADM4 BMKG harus terdiri dari 13 digit." }, { status: 400 });
  const { error } = await serviceClient().from("villages").update({ bmkg_adm4: adm4 || null, updated_at: new Date().toISOString() }).eq("id", context.villageId);
  if (error?.code === "42703") return NextResponse.json({ error: "Migrasi SatuDesa Weather belum diterapkan di database." }, { status: 503 });\n  if (error) return NextResponse.json({ error: "Gagal menyimpan kode wilayah BMKG." }, { status: 500 });
  return NextResponse.json({ success: true, adm4 });
}
