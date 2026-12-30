import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({ status: z.enum(["pending", "in_progress", "done", "cancelled"]) });

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin", "village_secretary", "operator"].includes(c.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Status disposisi tidak valid." }, { status: 400 });
  const { id } = await params;
  const db = await createSupabaseServerClient();
  let query = db.from("request_dispositions").select("id,assigned_to").eq("id", id).eq("village_id", c.villageId);
  if (c.role === "operator") query = query.eq("assigned_to", c.userId);
  const { data: existing } = await query.maybeSingle();
  if (!existing) return NextResponse.json({ error: "Disposisi tidak ditemukan atau bukan tugas Anda." }, { status: 404 });
  const { data, error } = await db.from("request_dispositions").update({ status: parsed.data.status })
    .eq("id", id).eq("village_id", c.villageId).select("id,status").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Status disposisi gagal diperbarui." }, { status: 400 });
  return NextResponse.json({ data });
}
