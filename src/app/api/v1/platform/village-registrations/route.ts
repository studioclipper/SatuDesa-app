import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";

const reviewSchema = z.object({
  id: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  note: z.string().trim().max(500).optional(),
});

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = adminClient();
  if (!db) return NextResponse.json({ error: "Layanan pendaftaran belum dikonfigurasi." }, { status: 503 });
  const { data, error } = await db.from("village_registration_requests")
    .select("id,applicant_id,applicant_name,email,phone,village_name,village_code,province_name,regency_name,district_name,address,requested_role,status,review_note,reviewed_at,created_at,created_village_id")
    .order("created_at", { ascending: false }).limit(300);
  if (error) return NextResponse.json({ error: "Daftar pengajuan desa tidak dapat dimuat." }, { status: 503 });
  return NextResponse.json({ data: data ?? [] });
}

export async function PATCH(request: Request) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Keputusan pengajuan tidak valid." }, { status: 400 });
  const db = adminClient();
  if (!db) return NextResponse.json({ error: "Layanan pendaftaran belum dikonfigurasi." }, { status: 503 });
  const { data, error } = await db.rpc("review_village_registration", {
    p_registration_id: parsed.data.id,
    p_reviewed_by: context.userId,
    p_decision: parsed.data.decision,
    p_review_note: parsed.data.note ?? null,
  });
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Kode desa sudah terdaftar. Periksa Manajemen Desa." : error.message || "Pengajuan gagal diproses." }, { status: 409 });
  return NextResponse.json({ ok: true, data });
}
