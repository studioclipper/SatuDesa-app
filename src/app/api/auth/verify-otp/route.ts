import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth/server";
import { roleHomes } from "@/lib/auth/roles";
import { hashNik } from "@/lib/security/nik";

const schema = z.object({ nik: z.string().trim().regex(/^\d{16}$/), token: z.string().trim().regex(/^\d{8}$/) });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Masukkan NIK dan OTP delapan digit yang valid." }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: "Layanan verifikasi belum dikonfigurasi." }, { status: 503 });

  try {
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: profile } = await admin.from("profiles").select("id").eq("nik_lookup_hash", hashNik(parsed.data.nik)).maybeSingle();
    if (!profile) return NextResponse.json({ error: "OTP tidak valid atau sudah kedaluwarsa." }, { status: 401 });
    const { data: userResult } = await admin.auth.admin.getUserById(profile.id);
    const email = userResult.user?.email;
    if (!email) return NextResponse.json({ error: "OTP tidak valid atau sudah kedaluwarsa." }, { status: 401 });

    const db = await createSupabaseServerClient();
    const { error } = await db.auth.verifyOtp({ email, token: parsed.data.token, type: "email" });
    if (error) return NextResponse.json({ error: "OTP tidak valid atau sudah kedaluwarsa." }, { status: 401 });

    const context = await getSessionContext();
    const nextPath = context ? roleHomes[context.role] : "/pending-access";
    return NextResponse.json({ ok: true, nextPath });
  } catch {
    return NextResponse.json({ error: "Verifikasi OTP gagal. Silakan coba kembali." }, { status: 400 });
  }
}
