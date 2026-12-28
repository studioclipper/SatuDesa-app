import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = await createSupabaseServerClient();
  const { data: memberships, error } = await db.from("village_memberships")
    .select("id,user_id,village_id,role,is_active,created_at,villages(name,code)")
    .order("created_at", { ascending: false }).limit(300);
  if (error) return NextResponse.json({ error: "Keanggotaan tidak dapat dimuat." }, { status: 400 });
  const userIds = [...new Set((memberships ?? []).map((item) => item.user_id))];
  const { data: profiles } = userIds.length
    ? await db.from("profiles").select("id,full_name").in("id", userIds)
    : { data: [] };
  const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]));
  const data = (memberships ?? []).map((item) => ({
    id: item.id, user_id: item.user_id, village_id: item.village_id, role: item.role,
    is_active: item.is_active, created_at: item.created_at,
    full_name: names.get(item.user_id) ?? "Pengguna",
    village_name: Array.isArray(item.villages) ? item.villages[0]?.name : item.villages?.name,
    village_code: Array.isArray(item.villages) ? item.villages[0]?.code : item.villages?.code,
  }));
  return NextResponse.json({ data });
}
