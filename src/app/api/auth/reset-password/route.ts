import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  const db = await createSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sesi pemulihan tidak valid atau sudah kedaluwarsa." }, { status: 401 });
  return NextResponse.json({ ok: true });
}
