import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({ password: z.string().min(10).max(72) });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Password minimal 10 karakter." }, { status: 400 });

  const db = await createSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sesi verifikasi tidak ditemukan. Ulangi verifikasi SMS." }, { status: 401 });
  if (user.user_metadata?.registration_phone_verified !== true) {
    return NextResponse.json({ error: "Verifikasi nomor HP harus diselesaikan sebelum membuat password." }, { status: 403 });
  }

  const { error } = await db.auth.updateUser({ password: parsed.data.password });
  if (error) return NextResponse.json({ error: "Password tidak dapat disimpan. Silakan coba kembali." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
