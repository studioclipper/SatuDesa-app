import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { hashNik } from "@/lib/security/nik";

const schema = z.object({ nik: z.string().trim().regex(/^\d{16}$/), password: z.string().min(8).max(72) });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "NIK atau password tidak valid." }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !publishableKey || !serviceKey) return NextResponse.json({ error: "Layanan login belum dikonfigurasi." }, { status: 503 });

  try {
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const digest = hashNik(parsed.data.nik);
    const { data: profile } = await admin.from("profiles").select("id").eq("nik_lookup_hash", digest).maybeSingle();
    if (!profile) return NextResponse.json({ error: "NIK atau password salah, atau email belum diverifikasi." }, { status: 401 });

    const { data: userResult } = await admin.auth.admin.getUserById(profile.id);
    const user = userResult.user;
    if (!user?.email || !user.email_confirmed_at) {
      return NextResponse.json({ error: "NIK atau password salah, atau email belum diverifikasi." }, { status: 401 });
    }

    const verifier = createClient(url, publishableKey, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
    const { error: passwordError } = await verifier.auth.signInWithPassword({ email: user.email, password: parsed.data.password });
    await verifier.auth.signOut();
    if (passwordError) return NextResponse.json({ error: "NIK atau password salah, atau email belum diverifikasi." }, { status: 401 });

    const { error: otpError } = await verifier.auth.signInWithOtp({
      email: user.email,
      options: { shouldCreateUser: false },
    });
    if (otpError) return NextResponse.json({ error: "OTP email gagal dikirim. Tunggu sebentar lalu coba lagi." }, { status: 429 });

    return NextResponse.json({ ok: true, otpRequired: true, message: "Kode OTP telah dikirim ke email terdaftar." });
  } catch {
    return NextResponse.json({ error: "Login tidak dapat diproses. Silakan coba kembali." }, { status: 400 });
  }
}
