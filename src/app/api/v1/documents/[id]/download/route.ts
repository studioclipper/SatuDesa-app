import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { downloadFromDrive } from "@/lib/google-drive";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionContext();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const db = await createSupabaseServerClient();
  const { data: document, error } = await db
    .from("documents")
    .select("id,title,drive_file_id,mime_type,size_bytes")
    .eq("id", id)
    .maybeSingle();

  if (error || !document) return NextResponse.json({ error: "Dokumen tidak ditemukan atau akses ditolak." }, { status: 404 });
  const inline = new URL(request.url).searchParams.get("inline") === "1";
  const safeInlineTypes = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp"]);
  const mimeType = safeInlineTypes.has(document.mime_type) ? document.mime_type : "application/octet-stream";
  if (document.size_bytes && document.size_bytes > 15 * 1024 * 1024) {
    return NextResponse.json({ error: "Dokumen melebihi batas unduh." }, { status: 413 });
  }

  try {
    const bytes = await downloadFromDrive(document.drive_file_id);
    if (bytes.byteLength > 15 * 1024 * 1024) {
      return NextResponse.json({ error: "Dokumen melebihi batas unduh." }, { status: 413 });
    }
    const filename = (document.title || "dokumen").replace(/[\r\n"]/g, "_").slice(0, 120);
    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Disposition": (inline && mimeType !== "application/octet-stream" ? "inline" : "attachment") + "; filename*=UTF-8''" + encodeURIComponent(filename),
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Dokumen gagal diunduh." }, { status: 502 });
  }
}
