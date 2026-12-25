import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth/server";
import { roleHomes } from "@/lib/auth/roles";

const schema = z.object({ email: z.string().email(), password: z.string().min(8) });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Email atau kata sandi tidak valid." }, { status: 400 });
  const db = await createSupabaseServerClient();
  const { error } = await db.auth.signInWithPassword(parsed.data);
  if (error) return NextResponse.json({ error: "Email atau kata sandi salah, atau email belum diverifikasi." }, { status: 401 });

  const context = await getSessionContext();
  if (!context) {
    await db.auth.signOut();
    return NextResponse.json({ error: "Akun berhasil diverifikasi, tetapi belum memiliki akses desa. Hubungi administrator untuk penetapan desa dan peran." }, { status: 403 });
  }
  return NextResponse.json({ ok: true, nextPath: roleHomes[context.role] });
}
