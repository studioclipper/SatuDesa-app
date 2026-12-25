import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({ email: z.string().email() });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Alamat email tidak valid." }, { status: 400 });
  const db = await createSupabaseServerClient();
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
  const { error } = await db.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: new URL("/auth/callback?next=/reset-password", baseUrl).toString(),
  });
  if (error) return NextResponse.json({ error: "Tautan pemulihan belum dapat dikirim. Silakan coba kembali." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
