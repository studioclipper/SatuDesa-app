import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { encryptNik, hashNik } from "@/lib/security/nik";

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  nik: z.string().trim().regex(/^\d{16}$/),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(8).max(20),
  address: z.string().trim().min(5).max(500),
});

function logRegisterFailure(stage: string, error: unknown, supabaseHost: string) {
  // Only log bounded metadata. Never log form values, tokens, keys, or provider messages.
  const candidate =
    typeof error === "object" && error !== null
      ? (error as { name?: unknown; code?: unknown; status?: unknown })
      : null;
  const errorName =
    typeof candidate?.name === "string" && /^[A-Za-z0-9_.-]{1,80}$/.test(candidate.name)
      ? candidate.name
      : "UnknownError";
  const errorCode =
    typeof candidate?.code === "string" && /^[A-Za-z0-9_.-]{1,64}$/.test(candidate.code)
      ? candidate.code
      : undefined;

  console.error("[auth/register] failed", {
    stage,
    supabaseHost,
    errorName,
    errorCode,
    status:
      typeof candidate?.status === "number" && Number.isInteger(candidate.status)
        ? candidate.status
        : undefined,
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

  // Keep Auth and Data API pinned to the same Supabase project for this deployment.
  const projectRef = process.env.SUPABASE_PROJECT_REF?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!projectRef || !/^[a-z0-9]{20}$/.test(projectRef) || !serviceKey || !publishableKey) {
    console.error("[auth/register] configuration invalid", {
      projectRefPresent: Boolean(projectRef),
      projectRefFormatValid: Boolean(projectRef && /^[a-z0-9]{20}$/.test(projectRef)),
      serviceRoleKeyPresent: Boolean(serviceKey),
      publishableKeyPresent: Boolean(publishableKey),
    });
    return NextResponse.json(
      { error: "Layanan pendaftaran belum dikonfigurasi." },
      { status: 503 },
    );
  }

  const url = `https://${projectRef}.supabase.co`;
  const supabaseHost = new URL(url).host;
  let stage = "nik_hash";
  // The service-role client uses the default public schema. The explicit any here
  // is limited to this server-side table access because generated DB types are absent.
  let adminClient: SupabaseClient | null = null;
  let createdAuthUserId: string | null = null;

  try {
    const input = parsed.data;
    const lookupHash = hashNik(input.nik);

    stage = "admin_client";
    adminClient = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    stage = "duplicate_nik_check";
    const { data: existing, error: lookupError } = await adminClient
      .from("profiles")
      .select("id")
      .eq("nik_lookup_hash", lookupHash)
      .maybeSingle();

    if (lookupError) {
      logRegisterFailure(stage, lookupError, supabaseHost);
      return NextResponse.json(
        { error: "Layanan pendaftaran sedang bermasalah. Silakan coba kembali." },
        { status: 503 },
      );
    }
    if (existing) {
      return NextResponse.json(
        { error: "Pendaftaran tidak dapat diproses. Periksa data atau hubungi administrator." },
        { status: 400 },
      );
    }

    stage = "auth_client";
    const authClient = createClient(url, publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    // Vercel preview links must return to the preview deployment, never localhost.
    const deploymentHost = process.env.VERCEL_URL?.trim();
    const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
    const appUrl = process.env.VERCEL_ENV === "production"
      ? configuredAppUrl || (deploymentHost ? "https://" + deploymentHost : new URL(req.url).origin)
      : deploymentHost ? "https://" + deploymentHost : configuredAppUrl || new URL(req.url).origin;
    const temporaryPassword = randomBytes(48).toString("base64url");

    stage = "auth_signup";
    const { data, error } = await authClient.auth.signUp({
      email: input.email,
      password: temporaryPassword,
      options: {
        data: { full_name: input.fullName, phone: input.phone, address: input.address },
        emailRedirectTo: new URL("/auth/callback?next=/auth/set-password", appUrl).toString(),
      },
    });

    // Supabase can return an obfuscated user with no identities for an existing email.
    // Never attach submitted profile or NIK data to an existing account.
    if (error || !data.user || data.user.identities?.length === 0) {
      if (error || !data.user) {
        logRegisterFailure(stage, error ?? new Error("Auth signup returned no user"), supabaseHost);
      }
      return NextResponse.json(
        { error: "Pendaftaran tidak dapat diproses. Periksa email atau hubungi administrator." },
        { status: 400 },
      );
    }
    createdAuthUserId = data.user.id;

    stage = "nik_encryption";
    const encryptedNik = encryptNik(input.nik);

    stage = "profile_upsert";
    const { error: profileError } = await adminClient.from("profiles").upsert(
      {
        id: createdAuthUserId,
        full_name: input.fullName,
        phone: input.phone,
        address: input.address,
        nik_encrypted: encryptedNik,
        nik_lookup_hash: lookupHash,
      },
      { onConflict: "id" },
    );
    if (profileError) throw profileError;

    return NextResponse.json({
      ok: true,
      confirmationRequired: !data.session,
      message: "Periksa email untuk verifikasi. Setelah tautan dibuka, buat password akun Anda.",
    });
  } catch (error) {
    logRegisterFailure(stage, error, supabaseHost);

    // Roll back Auth if encryption or profile persistence fails after signup.
    if (createdAuthUserId && adminClient) {
      try {
        const { error: rollbackError } = await adminClient.auth.admin.deleteUser(createdAuthUserId);
        if (rollbackError) logRegisterFailure("auth_rollback", rollbackError, supabaseHost);
      } catch (rollbackError) {
        logRegisterFailure("auth_rollback", rollbackError, supabaseHost);
      }
    }

    return NextResponse.json(
      {
        error:
          stage === "profile_upsert"
            ? "Pendaftaran gagal disimpan dengan aman. Silakan coba kembali."
            : "Pendaftaran tidak dapat diproses. Periksa data atau hubungi administrator.",
      },
      { status: stage === "profile_upsert" ? 503 : 500 },
    );
  }
}
