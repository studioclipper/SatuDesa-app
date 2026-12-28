import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth/server";
import { roleHomes } from "@/lib/auth/roles";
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
    if (!profile) return NextResponse.json({ error: "NIK atau password salah." }, { status: 401 });

    const { data: userResult } = await admin.auth.admin.getUserById(profile.id);
    const user = userResult.user;
    if (!user?.email || !user.email_confirmed_at) {
      return NextResponse.json({ error: "NIK atau password salah." }, { status: 401 });
    }

    // Sign in through the cookie-backed server client so the browser receives a session.
    const db = await createSupabaseServerClient();
    const { error } = await db.auth.signInWithPassword({ email: user.email, password: parsed.data.password });
    if (error) return NextResponse.json({ error: "NIK atau password salah." }, { status: 401 });

    const context = await getSessionContext();
    const nextPath = context ? roleHomes[context.role] : "/pending-access";
    return NextResponse.json({ ok: true, nextPath });
  } catch {
    return NextResponse.json({ error: "Login tidak dapat diproses. Silakan coba kembali." }, { status: 400 });
  }
}
