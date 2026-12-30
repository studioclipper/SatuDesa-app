import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  direction: z.enum(["incoming", "outgoing"]),
  registerNumber: z.string().trim().min(2).max(80),
  subject: z.string().trim().min(3).max(180),
  sender: z.string().trim().max(180).optional(),
  recipient: z.string().trim().max(180).optional(),
  letterDate: z.string().date(),
  status: z.enum(["draft", "registered", "dispatched", "archived"]).default("registered"),
  notes: z.string().trim().max(2000).optional(),
});

export async function GET() {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin", "village_secretary"].includes(c.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("village_correspondence")
    .select("id,direction,register_number,subject,sender,recipient,letter_date,status,notes,created_at")
    .eq("village_id", c.villageId).order("letter_date", { ascending: false }).limit(300);
  if (error) return NextResponse.json({ error: "Agenda surat tidak dapat dimuat." }, { status: 400 });
  return NextResponse.json({ data: data ?? [] });
}

export async function POST(req: Request) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin", "village_secretary"].includes(c.role)) return NextResponse.json({ error: "Hanya admin atau sekretaris desa yang dapat mengelola persuratan." }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Periksa nomor agenda, arah surat, perihal, dan tanggal surat." }, { status: 400 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("village_correspondence").insert({
    village_id: c.villageId, created_by: c.userId, direction: parsed.data.direction,
    register_number: parsed.data.registerNumber, subject: parsed.data.subject,
    sender: parsed.data.sender || null, recipient: parsed.data.recipient || null,
    letter_date: parsed.data.letterDate, status: parsed.data.status, notes: parsed.data.notes || null,
  }).select("id,direction,register_number,subject,sender,recipient,letter_date,status,notes,created_at").single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Nomor agenda sudah digunakan untuk jenis surat ini." : "Surat gagal dicatat." }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
