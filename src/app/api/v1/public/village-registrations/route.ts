import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  villageName: z.string().trim().min(2).max(160),
  villageCode: z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9-]+$/),
  provinceName: z.string().trim().min(2).max(120),
  regencyName: z.string().trim().min(2).max(120),
  districtName: z.string().trim().min(2).max(120),
  address: z.string().trim().min(5).max(500),
  requestedRole: z.enum(["village_admin", "village_head"]),
});

async function getAuthenticatedAccount() {
  const db = await createSupabaseServerClient();
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) return null;
  const { data: profile, error: profileError } = await db
    .from("profiles")
    .select("full_name, phone, nik_encrypted")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || !profile?.full_name || !profile.phone || !profile.nik_encrypted) return null;
  return { db, user, profile };
}

export async function GET() {
  try {
    const account = await getAuthenticatedAccount();
    if (!account) return NextResponse.json({ error: "Silakan login dan lengkapi identitas akun terlebih dahulu." }, { status: 401 });
    return NextResponse.json({
      identity: {
        fullName: account.profile.full_name,
        email: account.user.email ?? "",
        phone: account.profile.phone,
        nikMasked: "•••••••••••••••• (terverifikasi)",
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Data akun tidak dapat dimuat. Silakan login kembali." }, { status: 401 });
  }
}

export async function POST(request: Request) {
  const account = await getAuthenticatedAccount().catch(() => null);
  if (!account) return NextResponse.json({ error: "Sesi login tidak ditemukan atau profil belum lengkap. Silakan login kembali." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Periksa kembali seluruh data pendaftaran desa." }, { status: 400 });

  const input = parsed.data;
  const { error: registrationError } = await account.db.from("village_registration_requests").insert({
    applicant_id: account.user.id,
    applicant_name: account.profile.full_name,
    email: account.user.email ?? "",
    phone: account.profile.phone,
    village_name: input.villageName,
    village_code: input.villageCode.toUpperCase(),
    province_name: input.provinceName,
    regency_name: input.regencyName,
    district_name: input.districtName,
    address: input.address,
    requested_role: input.requestedRole,
  });
  if (registrationError) {
    console.error("[village-registration] database insert failed", {
      code: registrationError.code,
      errorName: registrationError.name ?? "DatabaseError",
    });
    if (registrationError.code === "23505") {
      const duplicateMessage = /village_registration_pending_name_district_uidx/i.test(registrationError.message)
        ? "Desa dengan nama dan kecamatan tersebut sudah memiliki pengajuan yang menunggu persetujuan."
        : "Kode desa tersebut sedang digunakan pada pengajuan lain.";
      return NextResponse.json({ error: duplicateMessage }, { status: 409 });
    }
    if (registrationError.code === "42P01") {
      return NextResponse.json({ error: "Tabel pendaftaran desa belum tersedia. Hubungi administrator." }, { status: 503 });
    }
    return NextResponse.json({ error: "Pendaftaran desa belum dapat disimpan. Silakan coba kembali." }, { status: 503 });
  }
  return NextResponse.json({ ok: true, next: "/pending-access", message: "Pengajuan desa berhasil dikirim dan menunggu persetujuan Superadmin." }, { status: 201 });
}
