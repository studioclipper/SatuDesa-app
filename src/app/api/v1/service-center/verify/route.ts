import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request:Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return NextResponse.json({valid:false,status:"invalid"});
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const db = await createSupabaseServerClient();
  const {data,error} = await db.rpc("verify_service_document",{p_token_hash:tokenHash});
  if (error || !data) return NextResponse.json({valid:false,status:"not_found"});
  return NextResponse.json(data);
}
