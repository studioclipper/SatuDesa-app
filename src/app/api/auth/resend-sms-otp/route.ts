import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { hashNik } from "@/lib/security/nik";
import { startSmsVerification } from "@/lib/auth/twilio-verify";

const schema = z.object({ nik: z.string().trim().regex(/^\d{16}$/) });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Data pendaftaran tidak valid." }, { status: 400 });
  const projectRef = process.env.SUPABASE_PROJECT_REF?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!projectRef || !serviceKey) return NextResponse.json({ error: "Layanan belum dikonfigurasi." }, { status: 503 });
  const admin = createClient(`https://${projectRef}.supabase.co`, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  try {
    const { data: profile } = await admin.from("profiles").select("id, phone")
      .eq("nik_lookup_hash", hashNik(parsed.data.nik)).maybeSingle();
    if (!profile?.phone) return NextResponse.json({ error: "Pendaftaran tidak ditemukan." }, { status: 404 });
    const { data: userResult } = await admin.auth.admin.getUserById(profile.id);
    if (!userResult.user || userResult.user.user_metadata?.registration_phone_verified === true) {
      return NextResponse.json({ error: "Pendaftaran ini tidak memerlukan OTP ulang." }, { status: 409 });
    }
    await startSmsVerification(profile.phone);
    return NextResponse.json({ ok: true, message: "Kode OTP baru telah dikirim." });
  } catch {
    return NextResponse.json({ error: "OTP belum dapat dikirim ulang. Coba beberapa saat lagi." }, { status: 502 });
  }
}
