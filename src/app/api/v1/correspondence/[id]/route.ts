import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  direction: z.enum(["incoming", "outgoing"]).optional(),
  registerNumber: z.string().trim().min(2).max(80).optional(),
  subject: z.string().trim().min(3).max(180).optional(),
  sender: z.string().trim().max(180).nullable().optional(),
  recipient: z.string().trim().max(180).nullable().optional(),
  letterDate: z.string().date().optional(),
  status: z.enum(["draft", "registered", "dispatched", "archived"]).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin", "village_secretary"].includes(c.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) return NextResponse.json({ error: "Perubahan data surat tidak valid." }, { status: 400 });
  const { id } = await params;
  const input = parsed.data;
  const update = {
    ...(input.direction ? { direction: input.direction } : {}),
    ...(input.registerNumber ? { register_number: input.registerNumber } : {}),
    ...(input.subject ? { subject: input.subject } : {}),
    ...(input.sender !== undefined ? { sender: input.sender } : {}),
    ...(input.recipient !== undefined ? { recipient: input.recipient } : {}),
    ...(input.letterDate ? { letter_date: input.letterDate } : {}),
    ...(input.status ? { status: input.status } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  };
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("village_correspondence").update(update)
    .eq("id", id).eq("village_id", c.villageId)
    .select("id,status").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Surat tidak ditemukan atau gagal diperbarui." }, { status: 400 });
  return NextResponse.json({ data });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin", "village_secretary"].includes(c.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("village_correspondence").delete()
    .eq("id", id).eq("village_id", c.villageId).select("id").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Surat tidak ditemukan atau gagal dihapus." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
