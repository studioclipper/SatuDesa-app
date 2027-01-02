import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { decryptApipediaToken } from "@/lib/apipedia/crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Konfigurasi database server belum lengkap.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function response(payload: unknown, status = 200, cache = "public, max-age=60, s-maxage=300, stale-while-revalidate=600") {
  return NextResponse.json(payload, { status, headers: { "Cache-Control": cache } });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const search = (params.get("search") ?? "").trim().slice(0, 80);
  const villageId = params.get("villageId");

  try {
    const db = serviceClient();
    if (!villageId) {
      if (search.length < 2) return response({ data: [] });
      const { data, error } = await db.from("villages")
        .select("id,name,province_name,regency_name,district_name")
        .eq("is_active", true).ilike("name", `%${search}%`)
        .order("name").limit(20);
      if (error) return response({ error: "Gagal mencari desa." }, 500);
      return response({ data: data ?? [] });
    }

    const { data: village, error: villageError } = await db.from("villages")
      .select("id,name,province_name,regency_name,district_name,bmkg_adm4")
      .eq("id", villageId).eq("is_active", true).maybeSingle();
    if (villageError?.code === "42703") return response({ error: "Migrasi SatuDesa Weather belum diterapkan di database. Administrator perlu menjalankan migrasi BMKG terlebih dahulu." }, 503);\n    if (villageError) return response({ error: "Gagal membaca wilayah desa." }, 500);
    if (!village) return response({ error: "Desa tidak ditemukan." }, 404);
    if (!village.bmkg_adm4) return response({ error: "Kode wilayah BMKG untuk desa ini belum diatur oleh administrator desa.", needsSetup: true }, 409);

    const { data: integration, error } = await db.from("platform_api_integrations")
      .select("token_ciphertext,token_iv,token_tag,enabled_services")
      .eq("id", "apipedia").maybeSingle();
    if (error || !integration) return response({ error: "Integrasi APIPedia belum dikonfigurasi." }, 503);
    if (integration.enabled_services?.bmkg !== true) return response({ error: "Layanan BMKG belum diaktifkan oleh Superadmin." }, 503);

    const token = decryptApipediaToken(integration);
    const upstream = await fetch(`https://api.apipedia.id/v1/cuaca?adm4=${encodeURIComponent(village.bmkg_adm4)}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const payload = await upstream.json().catch(() => null);
    if (!upstream.ok) return response({ error: "Layanan BMKG belum dapat mengambil data cuaca.", providerStatus: upstream.status }, 502);
    return response({ village: { id: village.id, name: village.name, province: village.province_name, regency: village.regency_name, district: village.district_name }, data: payload, source: "APIPedia · BMKG", fetchedAt: new Date().toISOString() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Layanan cuaca tidak tersedia.";
    return response({ error: message.includes("APIPEDIA_ENCRYPTION_KEY") ? "Kunci enkripsi APIPedia belum tersedia di server." : "Layanan cuaca sedang tidak dapat dihubungi." }, 503);
  }
}
