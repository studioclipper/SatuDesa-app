import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  status: z.enum(["in_review", "needs_revision", "approved", "rejected", "completed"]),
  note: z.string().trim().max(2000).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Status atau catatan tidak valid." }, { status: 400 });

  const { status, note } = parsed.data;
  const canApprove = ["village_head", "village_secretary"].includes(context.role);
  const canProcess = ["village_admin", "village_secretary", "operator"].includes(context.role);
  if (["approved", "rejected", "needs_revision"].includes(status) && !canApprove) {
    return NextResponse.json({ error: "Role Anda tidak memiliki kewenangan persetujuan." }, { status: 403 });
  }
  if (["in_review", "completed"].includes(status) && !canProcess) {
    return NextResponse.json({ error: "Role Anda tidak memiliki kewenangan memproses permohonan." }, { status: 403 });
  }

  const { id } = await params;
  const db = await createSupabaseServerClient();
  let lookup = db.from("service_requests").select("id,village_id,status").eq("id", id);
  if (context.villageId) lookup = lookup.eq("village_id", context.villageId);
  const { data: request, error: lookupError } = await lookup.maybeSingle();
  if (lookupError || !request) {
    return NextResponse.json({ error: "Permohonan tidak ditemukan." }, { status: 404 });
  }

  if (["approved", "rejected", "needs_revision"].includes(status)
    && !["submitted", "in_review", "needs_revision"].includes(request.status)) {
    return NextResponse.json({ error: "Permohonan ini sudah diputuskan." }, { status: 409 });
  }

  // The database trigger writes service_approvals in the same transaction as this
  // update. Do not insert a second approval row from the API route.
  const { data: updated, error: updateError } = await db
    .from("service_requests")
    .update({ status, decision_note: note || null })
    .eq("id", id)
    .select("id,status")
    .maybeSingle();

  if (updateError) {
    return NextResponse.json({ error: "Gagal memperbarui permohonan." }, { status: 400 });
  }
  if (!updated) {
    return NextResponse.json({ error: "Permohonan tidak dapat diperbarui dengan hak akses akun ini." }, { status: 403 });
  }

  return NextResponse.json({ ok: true, status: updated.status });
}