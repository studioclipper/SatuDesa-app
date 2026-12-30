import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("audit_logs")
    .select("id,action,resource_type,resource_id,metadata,created_at,village_id")
    .order("created_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: "Log audit tidak dapat dimuat." }, { status: 400 });
  return NextResponse.json({ data: data ?? [] });
}
