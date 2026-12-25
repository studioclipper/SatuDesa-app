import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(72),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Periksa kembali data pendaftaran. Kata sandi minimal 8 karakter." }, { status: 400 });

  const db = await createSupabaseServerClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
  const { data, error } = await db.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName, phone: parsed.data.phone || null },
      emailRedirectTo: new URL("/auth/callback", appUrl).toString(),
    },
  });
  if (error) return NextResponse.json({ error: "Pendaftaran tidak dapat diproses. Periksa email atau hubungi administrator." }, { status: 400 });

  return NextResponse.json({ ok: true, confirmationRequired: !data.session, accessApprovalRequired: true });
}
