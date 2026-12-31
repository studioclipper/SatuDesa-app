import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  applicantName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(8).max(20),
  villageName: z.string().trim().min(2).max(160),
  villageCode: z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9-]+$/),
  provinceName: z.string().trim().min(2).max(120),
  regencyName: z.string().trim().min(2).max(120),
  districtName: z.string().trim().min(2).max(120),
  address: z.string().trim().min(5).max(500),
  requestedRole: z.enum(["village_admin", "village_head"]),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Periksa kembali seluruh data pendaftaran desa." }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: "Layanan pendaftaran desa belum dikonfigurasi." }, { status: 503 });

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const input = parsed.data;
  let userId: string | null = null;
  let stage = "create_user";
  try {
    const temporaryPassword = randomBytes(48).toString("base64url");
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: input.email,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: { full_name: input.applicantName, phone: input.phone },
    });
    if (createError || !created.user) {
      return NextResponse.json({ error: "Email sudah digunakan atau akun tidak dapat dibuat. Silakan periksa kembali." }, { status: 400 });
    }
    userId = created.user.id;

    stage = "save_profile";
    const { error: profileError } = await admin.from("profiles").upsert({
      id: userId, full_name: input.applicantName, phone: input.phone,
      address: input.address,
    }, { onConflict: "id" });
    if (profileError) throw profileError;

    stage = "save_registration";
    const { error: registrationError } = await admin.from("village_registration_requests").insert({
      applicant_id: userId, applicant_name: input.applicantName, email: input.email,
      phone: input.phone, village_name: input.villageName,
      village_code: input.villageCode.toUpperCase(), province_name: input.provinceName,
      regency_name: input.regencyName, district_name: input.districtName,
      address: input.address, requested_role: input.requestedRole,
    });
    if (registrationError) {
      console.error("[village-registration] database insert failed", {
        code: registrationError.code,
        message: registrationError.message,
        details: registrationError.details,
        hint: registrationError.hint,
      });
      if (registrationError.code === "23505") {
        await admin.auth.admin.deleteUser(userId);
        const duplicateMessage = /village_registration_pending_name_district_uidx/i.test(registrationError.message)
          ? "Desa dengan nama dan kecamatan tersebut sudah memiliki pengajuan yang menunggu persetujuan."
          : "Kode desa tersebut sedang digunakan pada pengajuan lain.";
        return NextResponse.json({ error: duplicateMessage }, { status: 409 });
      }
      if (registrationError.code === "42P01") {
        throw new Error("Tabel pendaftaran desa belum tersedia. Terapkan migration Supabase terlebih dahulu.");
      }
      throw new Error(`Database registration insert failed (${registrationError.code ?? "unknown"}): ${registrationError.message}`);
    }

    stage = "sign_in";
    const sessionClient = await createSupabaseServerClient();
    const { error: signInError } = await sessionClient.auth.signInWithPassword({
      email: input.email, password: temporaryPassword,
    });
    if (signInError) throw signInError;

    return NextResponse.json({
      ok: true, next: "/auth/set-password",
      message: "Pengajuan desa berhasil dikirim dan menunggu persetujuan Superadmin.",
    }, { status: 201 });
  } catch (error) {
    console.error("[village-registration] failed", {
      stage,
      errorName: error instanceof Error ? error.name : "UnknownError",
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    if (userId) {
      try { await admin.auth.admin.deleteUser(userId); }
      catch { /* Keep the original failure; cleanup is best effort. */ }
    }
    return NextResponse.json({ error: "Pendaftaran belum dapat diproses. Silakan coba kembali." }, { status: 503 });
  }
}
