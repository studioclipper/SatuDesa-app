import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  status: z.enum(["in_review", "acknowledged", "rejected"]),
  response: z.string().trim().max(2000).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin", "village_secretary"].includes(c.role)) return NextResponse.json({ error: "Hanya admin atau sekretaris desa yang dapat menindaklanjuti laporan wilayah." }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Status atau tanggapan tidak valid." }, { status: 400 });
  const { id } = await params;
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("territory_reports").update({
    status: parsed.data.status, response: parsed.data.response || null,
  }).eq("id", id).eq("village_id", c.villageId).select("id,status").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Laporan wilayah tidak ditemukan atau gagal diperbarui." }, { status: 400 });
  return NextResponse.json({ data });
}
