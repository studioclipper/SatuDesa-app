import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { encryptNik, hashNik } from "@/lib/security/nik";

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  nik: z.string().trim().regex(/^\d{16}$/),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(8).max(20),
  address: z.string().trim().min(5).max(500),
});

function logRegisterFailure(stage: string, error: unknown) {
  // Never log submitted form values, auth tokens, encryption keys, or raw provider messages.
  const candidate = error as { name?: unknown; code?: unknown; status?: unknown } | null;
  console.error("[auth/register] failed", {
    stage,
    errorName: typeof candidate?.name === "string" ? candidate.name : "UnknownError",
    errorCode: typeof candidate?.code === "string" ? candidate.code : undefined,
    status: typeof candidate?.status === "number" ? candidate.status : undefined,
  });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali nama, NIK 16 digit, email, nomor HP, dan alamat." },
      { status: 400 },
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error("[auth/register] configuration missing", {
      supabaseUrlPresent: Boolean(url),
      serviceRoleKeyPresent: Boolean(serviceKey),
    });
    return NextResponse.json({ error: "Layanan pendaftaran belum dikonfigurasi." }, { status: 503 });
  }

  let stage = "nik_hash";
  try {
    const input = parsed.data;
    const lookupHash = hashNik(input.nik);

    stage = "admin_client";
    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    // Pin profile operations to the schema exposed by the SatuDesa Supabase Data API.
    const publicDb = admin.schema("public");

    stage = "duplicate_nik_check";
    const { data: existing, error: lookupError } = await publicDb
      .from("profiles")
      .select("id")
      .eq("nik_lookup_hash", lookupHash)
      .maybeSingle();

    if (lookupError) {
      logRegisterFailure(stage, lookupError);
      return NextResponse.json({ error: "Layanan pendaftaran sedang bermasalah. Silakan coba kembali." }, { status: 503 });
    }
    if (existing) {
      return NextResponse.json(
        { error: "Pendaftaran tidak dapat diproses. Periksa data atau hubungi administrator." },
        { status: 400 },
      );
    }

    stage = "supabase_server_client";
    const db = await createSupabaseServerClient();
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
    const temporaryPassword = randomBytes(48).toString("base64url");

    stage = "auth_signup";
    const { data, error } = await db.auth.signUp({
      email: input.email,
      password: temporaryPassword,
      options: {
        data: { full_name: input.fullName, phone: input.phone, address: input.address },
        emailRedirectTo: new URL("/auth/callback?next=/auth/set-password", appUrl).toString(),
      },
    });

    if (error || !data.user) {
      logRegisterFailure(stage, error ?? new Error("Auth signup returned no user"));
      return NextResponse.json(
        { error: "Pendaftaran tidak dapat diproses. Periksa email atau hubungi administrator." },
        { status: 400 },
      );
    }

    stage = "nik_encryption";
    const encryptedNik = encryptNik(input.nik);

    stage = "profile_upsert";
    const { error: profileError } = await publicDb.from("profiles").upsert(
      {
        id: data.user.id,
        full_name: input.fullName,
        phone: input.phone,
        address: input.address,
        nik_encrypted: encryptedNik,
        nik_lookup_hash: lookupHash,
      },
      { onConflict: "id" },
    );

    if (profileError) {
      logRegisterFailure(stage, profileError);
      stage = "auth_rollback";
      const { error: rollbackError } = await admin.auth.admin.deleteUser(data.user.id);
      if (rollbackError) logRegisterFailure(stage, rollbackError);
      return NextResponse.json(
        { error: "Pendaftaran gagal disimpan dengan aman. Silakan coba kembali." },
        { status: 503 },
      );
    }

    return NextResponse.json({
      ok: true,
      confirmationRequired: !data.session,
      message: "Periksa email untuk verifikasi. Setelah tautan dibuka, buat password akun Anda.",
    });
  } catch (error) {
    logRegisterFailure(stage, error);
    return NextResponse.json(
      { error: "Pendaftaran tidak dapat diproses. Periksa data atau hubungi administrator." },
      { status: 500 },
    );
  }
}
