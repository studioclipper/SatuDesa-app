import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";

const schema = z.object({ status: z.enum(["verified","rejected"]) });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin","village_secretary"].includes(c.role)) return NextResponse.json({ error: "Hanya admin desa atau sekretaris desa yang dapat memverifikasi peristiwa." }, { status: 403 });
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Status verifikasi tidak valid." }, { status: 400 });
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url||!key) return NextResponse.json({ error: "Layanan verifikasi belum dikonfigurasi." }, { status: 503 });
  const db=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:event,error:readError}=await db.from("resident_events").select("id,resident_id,event_type,status").eq("id",id).eq("village_id",c.villageId).maybeSingle();
  if (readError||!event) return NextResponse.json({error:"Peristiwa tidak ditemukan."},{status:404});
  if (event.status!=="recorded") return NextResponse.json({error:"Peristiwa ini sudah diproses dan tidak dapat diubah lagi."},{status:409});
  const {data:updated,error}=await db.from("resident_events").update({status:parsed.data.status,verified_by:c.userId,verified_at:new Date().toISOString()}).eq("id",id).eq("village_id",c.villageId).eq("status","recorded").select("id,status").maybeSingle();
  if (error||!updated) return NextResponse.json({error:"Status peristiwa gagal diperbarui."},{status:400});
  if (parsed.data.status==="verified") {
    const nextStatus=event.event_type==="move_in"?"active":event.event_type==="move_out"?"moved_out":event.event_type==="death"?"deceased":null;
    if (nextStatus) {
      const {error:residentError}=await db.from("residents").update({resident_status:nextStatus}).eq("id",event.resident_id).eq("village_id",c.villageId);
      if (residentError) {
        await db.from("resident_events").update({status:"recorded",verified_by:null,verified_at:null}).eq("id",id).eq("village_id",c.villageId);
        return NextResponse.json({error:"Status penduduk gagal disinkronkan; verifikasi dibatalkan."},{status:400});
      }
    }
  }
  return NextResponse.json({data:updated,message:parsed.data.status==="verified"?"Peristiwa diverifikasi dan status penduduk disinkronkan.":"Peristiwa ditolak."});
}
