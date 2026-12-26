import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { encryptNik, hashNik, maskNik } from "@/lib/security/nik";

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  nik: z.string().trim().regex(/^\d{16}$/),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(8).max(20),
  address: z.string().trim().min(5).max(500),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Periksa kembali nama, NIK 16 digit, email, nomor HP, dan alamat." }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: "Layanan pendaftaran belum dikonfigurasi." }, { status: 503 });

  try {
    const input = parsed.data;
    const lookupHash = hashNik(input.nik);
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: existing } = await admin.from("profiles").select("id").eq("nik_lookup_hash", lookupHash).maybeSingle();
    if (existing) return NextResponse.json({ error: "Pendaftaran tidak dapat diproses. Periksa data atau hubungi administrator." }, { status: 400 });

    const db = await createSupabaseServerClient();
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
    const temporaryPassword = randomBytes(48).toString("base64url");
    const { data, error } = await db.auth.signUp({
      email: input.email,
      password: temporaryPassword,
      options: {
        data: { full_name: input.fullName, phone: input.phone, address: input.address },
        emailRedirectTo: new URL("/auth/callback?next=/auth/set-password", appUrl).toString(),
      },
    });
    if (error || !data.user) return NextResponse.json({ error: "Pendaftaran tidak dapat diproses. Periksa email atau hubungi administrator." }, { status: 400 });

    const { error: profileError } = await admin.from("profiles").upsert({
      id: data.user.id,
      full_name: input.fullName,
      phone: input.phone,
      address: input.address,
      nik_encrypted: encryptNik(input.nik),
      nik_lookup_hash: lookupHash,
    }, { onConflict: "id" });

    if (profileError) {
      await admin.auth.admin.deleteUser(data.user.id);
      return NextResponse.json({ error: "Pendaftaran gagal disimpan dengan aman. Silakan coba kembali." }, { status: 503 });
    }

    return NextResponse.json({
      ok: true,
      confirmationRequired: !data.session,
      message: "Periksa email untuk verifikasi. Setelah tautan dibuka, buat password akun Anda.",
    });
  } catch {
    return NextResponse.json({ error: "Pendaftaran tidak dapat diproses. Periksa data atau hubungi administrator." }, { status: 400 });
  }
}
