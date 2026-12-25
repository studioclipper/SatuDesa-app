import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { roleHomes, type AppRole } from "@/lib/auth/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({ membershipId: z.string().uuid() });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Pilihan desa atau peran tidak valid." }, { status: 400 });
  }

  const db = await createSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: membership, error } = await db
    .from("village_memberships")
    .select("id,role")
    .eq("id", parsed.data.membershipId)
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (error || !membership) {
    return NextResponse.json({ error: "Keanggotaan aktif tidak ditemukan." }, { status: 403 });
  }

  const cookieStore = await cookies();
  cookieStore.set("satudesa-membership", membership.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return NextResponse.json({ ok: true, nextPath: roleHomes[membership.role as AppRole] });
}