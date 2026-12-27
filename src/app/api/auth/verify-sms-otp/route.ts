import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hashNik } from "@/lib/security/nik";
import { checkSmsVerification } from "@/lib/auth/twilio-verify";

const schema = z.object({
  nik: z.string().trim().regex(/^\d{16}$/),
  token: z.string().trim().regex(/^\d{4,10}$/),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Masukkan NIK dan kode OTP yang valid." }, { status: 400 });

  const projectRef = process.env.SUPABASE_PROJECT_REF?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!projectRef || !serviceKey) return NextResponse.json({ error: "Layanan verifikasi belum dikonfigurasi." }, { status: 503 });

  const url = `https://${projectRef}.supabase.co`;
  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  try {
    const { data: profile, error: profileError } = await admin.from("profiles")
      .select("id, phone").eq("nik_lookup_hash", hashNik(parsed.data.nik)).maybeSingle();
    if (profileError || !profile?.phone) return NextResponse.json({ error: "OTP tidak valid atau kedaluwarsa." }, { status: 401 });

    const approved = await checkSmsVerification(profile.phone, parsed.data.token);
    if (!approved) return NextResponse.json({ error: "Kode OTP salah atau sudah kedaluwarsa." }, { status: 401 });

    const { data: userResult, error: userError } = await admin.auth.admin.getUserById(profile.id);
    const user = userResult.user;
    if (userError || !user?.email) return NextResponse.json({ error: "Akun pendaftaran tidak ditemukan." }, { status: 404 });

    const temporaryPassword = randomBytes(48).toString("base64url");
    const { error: updateError } = await admin.auth.admin.updateUserById(profile.id, {
      password: temporaryPassword,
      user_metadata: { ...user.user_metadata, registration_phone_verified: true, phone_verified_at: new Date().toISOString() },
    });
    if (updateError) throw updateError;

    const supabase = await createSupabaseServerClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: temporaryPassword,
    });
    if (signInError) throw signInError;

    return NextResponse.json({ ok: true, next: "/auth/set-password" });
  } catch (error) {
    const candidate = error as { message?: string };
    console.error("[auth/verify-sms-otp] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      configurationMissing: candidate?.message === "TWILIO_CONFIGURATION_MISSING",
    });
    if (candidate?.message === "TWILIO_CONFIGURATION_MISSING") {
      return NextResponse.json({ error: "Layanan SMS belum dikonfigurasi." }, { status: 503 });
    }
    return NextResponse.json({ error: "Verifikasi OTP gagal. Silakan coba kembali." }, { status: 400 });
  }
}
