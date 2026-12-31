import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (context.role !== "platform_admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const checkedAt = new Date().toISOString();
  const db = await createSupabaseServerClient();
  const { error } = await db.from("villages").select("id", { head: true, count: "exact" }).limit(1);
  const databaseStatus = error ? "degraded" : "ok";
  const data = [
    { name: "API SatuDesa", status: "ok", detail: "Endpoint platform merespons permintaan.", checked_at: checkedAt },
    { name: "Koneksi database", status: databaseStatus, detail: error ? "Pemeriksaan database gagal." : "Koneksi database berhasil.", checked_at: checkedAt },
  ];
  return NextResponse.json({ status: databaseStatus === "ok" ? "ok" : "degraded", data, checkedAt }, { status: databaseStatus === "ok" ? 200 : 503 });
}
