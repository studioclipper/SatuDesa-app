import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  residentId: z.string().uuid(),
  eventType: z.enum(["birth","death","move_in","move_out","marriage","divorce","correction"]),
  eventDate: z.string().date(),
  referenceNumber: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(1000).default(""),
});

export async function GET() {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin","village_head","village_secretary","operator"].includes(c.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("resident_events")
    .select("id,event_type,event_date,reference_number,notes,status,created_at,residents(id,full_name,nik_masked)")
    .eq("village_id", c.villageId).order("event_date", { ascending: false }).limit(300);
  if (error) return NextResponse.json({ error: "Riwayat peristiwa penduduk tidak dapat dimuat." }, { status: 400 });
  return NextResponse.json({ data: data ?? [] });
}

export async function POST(request: Request) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin","village_secretary","operator"].includes(c.role)) return NextResponse.json({ error: "Role Anda tidak dapat mencatat peristiwa penduduk." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Data peristiwa penduduk tidak valid." }, { status: 400 });
  const input = parsed.data;
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("resident_events").insert({
    village_id: c.villageId, resident_id: input.residentId, event_type: input.eventType,
    event_date: input.eventDate, reference_number: input.referenceNumber || null,
    notes: input.notes, created_by: c.userId,
  }).select("id,event_type,event_date,status").single();
  if (error) return NextResponse.json({ error: "Peristiwa penduduk gagal disimpan." }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
