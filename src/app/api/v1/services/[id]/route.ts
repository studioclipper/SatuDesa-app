import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  code: z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9_-]+$/),
  name: z.string().trim().min(3).max(120),
  description: z.string().trim().max(2000),
  requirements: z.array(z.string().trim().min(1).max(160)).max(30),
  estimatedDays: z.number().int().min(0).max(365),
  feeAmount: z.number().min(0).max(1000000000),
  isActive: z.boolean(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!context.villageId || context.role !== "village_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Data layanan tidak valid." }, { status: 400 });
  const { id } = await params;
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("village_service_catalog").update({
    code: parsed.data.code, name: parsed.data.name, description: parsed.data.description,
    requirements: parsed.data.requirements, estimated_days: parsed.data.estimatedDays,
    fee_amount: parsed.data.feeAmount, is_active: parsed.data.isActive,
  }).eq("id", id).eq("village_id", context.villageId)
    .select("id,code,name,description,requirements,estimated_days,fee_amount,is_active").maybeSingle();
  if (error) return NextResponse.json({ error: "Layanan gagal diperbarui." }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Layanan tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ data });
}
