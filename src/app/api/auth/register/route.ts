import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { encryptNik, hashNik } from "@/lib/security/nik";
import { normalizeIndonesianPhone, startSmsVerification } from "@/lib/auth/twilio-verify";

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  nik: z.string().trim().regex(/^\d{16}$/),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(8).max(24),
  address: z.string().trim().min(5).max(500),
});

function logFailure(stage: string, error: unknown, supabaseHost: string) {
  const candidate = typeof error === "object" && error !== null
    ? error as { name?: unknown; code?: unknown; status?: unknown }
    : null;
  console.error("[auth/register] failed", {
    stage,
    supabaseHost,
    errorName: typeof candidate?.name === "string" ? candidate.name.slice(0, 80) : "UnknownError",
    errorCode: typeof candidate?.code === "string" ? candidate.code.slice(0, 64) : undefined,
    status: typeof candidate?.status === "number" ? candidate.status : undefined,
  });
}

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Periksa nama, NIK 16 digit, email, nomor HP, dan alamat." }, { status: 400 });
  }

  const projectRef = process.env.SUPABASE_PROJECT_REF?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!projectRef || !/^[a-z0-9]{20}$/.test(projectRef) || !serviceKey) {
    return NextResponse.json({ error: "Layanan pendaftaran belum dikonfigurasi." }, { status: 503 });
  }

  let phone: string;
  try {
    phone = normalizeIndonesianPhone(parsed.data.phone);
  } catch {
    return NextResponse.json({ error: "Nomor HP tidak valid. Gunakan format 08xxxxxxxxxx atau +628xxxxxxxxxx." }, { status: 400 });
  }

  const url = `https://${projectRef}.supabase.co`;
  const host = new URL(url).host;
  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  let createdUserId: string | null = null;
  let stage = "duplicate_check";

  try {
    const lookupHash = hashNik(parsed.data.nik);
    const { data: existingNik, error: nikError } = await admin.from("profiles")
      .select("id").eq("nik_lookup_hash", lookupHash).maybeSingle();
    if (nikError) throw nikError;
    const { data: existingPhone, error: phoneError } = await admin.from("profiles")
      .select("id").eq("phone", phone).maybeSingle();
    if (phoneError) throw phoneError;
    if (existingNik || existingPhone) {
      return NextResponse.json({ error: "NIK atau nomor HP sudah terdaftar." }, { status: 409 });
    }

    stage = "create_auth_user";
    const temporaryPassword = randomBytes(48).toString("base64url");
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: parsed.data.email,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.fullName,
        phone,
        address: parsed.data.address,
        registration_phone_verified: false,
      },
    });
    if (createError || !created.user) {
      if (createError) throw createError;
      throw new Error("AUTH_USER_NOT_CREATED");
    }
    createdUserId = created.user.id;

    stage = "save_profile";
    const { error: profileError } = await admin.from("profiles").upsert({
      id: createdUserId,
      full_name: parsed.data.fullName,
      phone,
      address: parsed.data.address,
      nik_encrypted: encryptNik(parsed.data.nik),
      nik_lookup_hash: lookupHash,
    }, { onConflict: "id" });
    if (profileError) throw profileError;

    stage = "send_sms";
    await startSmsVerification(phone);

    return NextResponse.json({
      ok: true,
      phone: `${phone.slice(0, 5)}••••${phone.slice(-3)}`,
      message: "Kode verifikasi dikirim melalui SMS.",
    });
  } catch (error) {
    logFailure(stage, error, host);
    if (createdUserId) {
      await admin.auth.admin.deleteUser(createdUserId).catch(() => undefined);
    }
    const candidate = error as { message?: string; status?: number };
    if (candidate?.message === "TWILIO_CONFIGURATION_MISSING") {
      return NextResponse.json({ error: "Layanan SMS belum dikonfigurasi. Tambahkan kredensial Twilio di Vercel." }, { status: 503 });
    }
    if (stage === "send_sms") {
      return NextResponse.json({ error: "SMS OTP gagal dikirim. Periksa konfigurasi Twilio dan nomor tujuan." }, { status: 502 });
    }
    return NextResponse.json({ error: "Pendaftaran tidak dapat diproses. Periksa email atau hubungi administrator." }, { status: 400 });
  }
}
