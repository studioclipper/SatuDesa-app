import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({ status: z.enum(["approved", "hidden", "rejected"]) });
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Akses khusus Superadmin." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Status moderasi tidak valid." }, { status: 400 });
  const { id } = await params;
  const db = await createSupabaseServerClient();
  const { error } = await db.from("news_comments").update({ status: parsed.data.status }).eq("id", id);
  if (error) return NextResponse.json({ error: "Moderasi komentar gagal." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
