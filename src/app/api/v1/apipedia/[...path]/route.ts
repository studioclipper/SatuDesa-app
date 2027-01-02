import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { decryptApipediaToken } from "@/lib/apipedia/crypto";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ path: string[] }> };

const servicePrefixes: Record<string, string[]> = {
  bmkg: ["gempa/terkini", "gempa/m5", "gempa/dirasakan", "cuaca"],
  holidays: ["libur/berikutnya", "libur/cek", "libur/hari-kerja", "libur/tahun"],
  ocrKtp: ["ocr/ktp"],
  ocrSim: ["ocr/sim"],
  schools: ["sekolah/cari"],
  universities: ["kampus", "kampus/cari"],
  hospitals: ["rumah-sakit/cari"],
  npwp: ["npwp/parse"],
};

function resolveService(path: string[]) {
  const value = path.join("/");
  if (value === "me/quota") return { service: "quota", endpoint: value };
  for (const [service, prefixes] of Object.entries(servicePrefixes)) {
    if (prefixes.some((prefix) => value === prefix || value.startsWith(prefix + "/"))) return { service, endpoint: value };
  }
  return null;
}

async function forward(request: Request, context: Context, method: "GET" | "POST") {
  const session = await getSessionContext();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { path } = await context.params;
  const resolved = resolveService(path);
  if (!resolved) return NextResponse.json({ error: "Endpoint APIPedia tidak diizinkan." }, { status: 404 });
  if (resolved.service === "quota" && session.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const db = await createSupabaseServerClient();
  const { data: settings, error } = await db.from("platform_api_integrations")
    .select("token_ciphertext,token_iv,token_tag,enabled_services").eq("id", "apipedia").maybeSingle();
  if (error || !settings) return NextResponse.json({ error: "Integrasi APIPedia belum dikonfigurasi." }, { status: 503 });
  if (resolved.service !== "quota" && settings.enabled_services?.[resolved.service] !== true) {
    return NextResponse.json({ error: "Layanan APIPedia ini sedang dinonaktifkan oleh Superadmin." }, { status: 403 });
  }

  let token: string;
  try { token = decryptApipediaToken(settings); }
  catch { return NextResponse.json({ error: "Kunci enkripsi APIPedia tidak tersedia atau tidak cocok." }, { status: 503 }); }

  const incomingUrl = new URL(request.url);
  const upstreamUrl = new URL("https://api.apipedia.id/v1/" + resolved.endpoint);
  incomingUrl.searchParams.forEach((value, key) => upstreamUrl.searchParams.set(key, value));
  const headers = new Headers({ Authorization: `Bearer ${token}`, Accept: "application/json" });
  let body: string | undefined;
  if (method === "POST") {
    const raw = await request.text();
    if (raw.length > 11_000_000) return NextResponse.json({ error: "Ukuran berkas melewati batas." }, { status: 413 });
    body = raw;
    headers.set("Content-Type", request.headers.get("content-type") ?? "application/json");
  }
  try {
    const upstream = await fetch(upstreamUrl, { method, headers, body, cache: "no-store", signal: AbortSignal.timeout(25_000) });
    const payload = await upstream.json().catch(() => ({ is_success: false, message: "Respons APIPedia tidak valid.", data: null }));
    return NextResponse.json(payload, { status: upstream.status, headers: { "Cache-Control": "no-store, private" } });
  } catch {
    return NextResponse.json({ is_success: false, message: "APIPedia tidak dapat dihubungi saat ini.", data: null }, { status: 502, headers: { "Cache-Control": "no-store, private" } });
  }
}

export async function GET(request: Request, context: Context) { return forward(request, context, "GET"); }
export async function POST(request: Request, context: Context) { return forward(request, context, "POST"); }
