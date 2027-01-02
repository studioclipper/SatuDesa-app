import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { downloadFromDrive } from "@/lib/google-drive";

export const runtime = "nodejs";
const staffRoles = ["village_admin","village_head","village_secretary","operator"];

export async function GET(_request:Request, context:{params:Promise<{id:string}>}) {
  const session=await getSessionContext();
  if(!session) return NextResponse.json({error:"Unauthorized"},{status:401});
  const {id}=await context.params;
  const db=await createSupabaseServerClient();
  const {data:delivery}=await db.from("service_digital_deliveries").select("id,document_id,recipient_id,status").eq("id",id).maybeSingle();
  if(!delivery || delivery.status!=="available" || (delivery.recipient_id!==session.userId && !staffRoles.includes(session.role))) {
    return NextResponse.json({error:"Dokumen digital tidak ditemukan atau akses ditolak."},{status:404});
  }
  const {data:document}=await db.from("documents").select("title,drive_file_id,mime_type,size_bytes").eq("id",delivery.document_id).maybeSingle();
  if(!document) return NextResponse.json({error:"Dokumen tidak tersedia."},{status:404});
  if(document.size_bytes && document.size_bytes>15*1024*1024) return NextResponse.json({error:"Dokumen melebihi batas unduh."},{status:413});
  try {
    const bytes=await downloadFromDrive(document.drive_file_id);
    if(bytes.byteLength>15*1024*1024) return NextResponse.json({error:"Dokumen melebihi batas unduh."},{status:413});
    const safeMime=new Set(["application/pdf","image/png","image/jpeg","image/webp"]);
    const mime=safeMime.has(document.mime_type??"")?document.mime_type:"application/octet-stream";
    const filename=(document.title||"surat-digital").replace(/[\\r\\n"]/g,"_").slice(0,120);
    return new Response(new Uint8Array(bytes),{status:200,headers:{"Content-Type":mime,"Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(filename),"Content-Length":String(bytes.byteLength),"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  } catch {
    return NextResponse.json({error:"Dokumen gagal diunduh dari penyimpanan desa."},{status:502});
  }
}
