import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { encryptApipediaToken } from "@/lib/apipedia/crypto";

export const dynamic = "force-dynamic";
const serviceKeys = ["bmkg", "holidays", "ocrKtp", "ocrSim", "schools", "universities", "hospitals", "npwp"] as const;

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("platform_api_integrations").select("enabled_services,updated_at").eq("id", "apipedia").maybeSingle();
  if (error) return NextResponse.json({ error: "Gagal membaca pengaturan integrasi." }, { status: 500 });
  return NextResponse.json({ configured: Boolean(data), hasToken: Boolean(data), enabledServices: data?.enabled_services ?? {}, updatedAt: data?.updated_at ?? null });
}

export async function POST(request: Request) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  let body: { token?: string; enabledServices?: Record<string, unknown> };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 }); }
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (token && !/^apk_[A-Za-z0-9_-]{12,}$/.test(token)) return NextResponse.json({ error: "Format token APIPedia tidak valid." }, { status: 400 });
  const enabledServices = Object.fromEntries(serviceKeys.map((key) => [key, body.enabledServices?.[key] === true]));
  const db = await createSupabaseServerClient();
  const { data: existing, error: readError } = await db.from("platform_api_integrations").select("token_ciphertext,token_iv,token_tag").eq("id", "apipedia").maybeSingle();
  if (readError) return NextResponse.json({ error: "Gagal membaca konfigurasi." }, { status: 500 });
  if (!token && !existing) return NextResponse.json({ error: "Masukkan token APIPedia terlebih dahulu." }, { status: 400 });
  let encrypted = existing;
  if (token) {
    try { encrypted = encryptApipediaToken(token); }
    catch { return NextResponse.json({ error: "Kunci enkripsi server belum dikonfigurasi. Tambahkan APIPEDIA_ENCRYPTION_KEY di Vercel." }, { status: 503 }); }
  }
  const { error } = await db.from("platform_api_integrations").upsert({
    id: "apipedia", ...encrypted, enabled_services: enabledServices, updated_by: context.userId, updated_at: new Date().toISOString(),
  }, { onConflict: "id" });
  if (error) return NextResponse.json({ error: "Gagal menyimpan konfigurasi. Pastikan migrasi database sudah diterapkan." }, { status: 500 });
  return NextResponse.json({ success: true, hasToken: true, enabledServices });
}
