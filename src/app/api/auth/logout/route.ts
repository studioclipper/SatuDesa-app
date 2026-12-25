import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  const db = await createSupabaseServerClient();
  await db.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.set("satudesa-membership", "", { path: "/", maxAge: 0 });
  return NextResponse.json({ ok: true });
}