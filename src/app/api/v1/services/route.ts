import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  code: z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9_-]+$/),
  name: z.string().trim().min(3).max(120),
  description: z.string().trim().max(2000).default(""),
  requirements: z.array(z.string().trim().min(1).max(160)).max(30).default([]),
  estimatedDays: z.coerce.number().int().min(0).max(365).default(3),
  feeAmount: z.coerce.number().min(0).max(1000000000).default(0),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!context.villageId) return NextResponse.json({ data: [] });
  const db = await createSupabaseServerClient();
  let query = db.from("village_service_catalog")
    .select("id,code,name,description,requirements,estimated_days,fee_amount,is_active,created_at")
    .eq("village_id", context.villageId).order("name").limit(200);
  if (context.role === "citizen") query = query.eq("is_active", true);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Katalog layanan tidak dapat dimuat." }, { status: 400 });
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!context.villageId || context.role !== "village_admin") return NextResponse.json({ error: "Hanya admin desa yang dapat mengelola katalog layanan." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Data layanan tidak valid." }, { status: 400 });
  const db = await createSupabaseServerClient();
  const { data, error } = await db.from("village_service_catalog").insert({
    village_id: context.villageId, code: parsed.data.code, name: parsed.data.name,
    description: parsed.data.description, requirements: parsed.data.requirements,
    estimated_days: parsed.data.estimatedDays, fee_amount: parsed.data.feeAmount,
    is_active: parsed.data.isActive, created_by: context.userId,
  }).select("id,code,name,description,requirements,estimated_days,fee_amount,is_active").single();
  if (error) return NextResponse.json({ error: "Layanan gagal disimpan. Pastikan kode layanan belum digunakan." }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
