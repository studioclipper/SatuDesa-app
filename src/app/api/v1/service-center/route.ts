import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const staffRoles = ["village_admin","village_head","village_secretary","operator"];
const schema = z.discriminatedUnion("action", [
  z.object({action:z.literal("event"),requestId:z.string().uuid(),eventType:z.enum(["verified","revision_requested","approved","rejected","ready_for_pickup","picked_up","delivery_assigned","out_for_delivery","delivered","completed","note"]),title:z.string().trim().min(3).max(120),description:z.string().trim().max(1000).default(""),visibleToCitizen:z.boolean().default(true)}),
  z.object({action:z.literal("issue_qr"),requestId:z.string().uuid(),registerNumber:z.string().trim().min(2).max(80),documentTitle:z.string().trim().min(3).max(180)}),
  z.object({action:z.literal("pickup"),requestId:z.string().uuid(),pickupAt:z.string().datetime(),notes:z.string().max(500).default("")}),
  z.object({action:z.literal("delivery"),requestId:z.string().uuid(),deliveryAddress:z.string().trim().min(5).max(500),deliveryNote:z.string().max(500).default(""),scheduledAt:z.string().datetime().optional()}),
  z.object({action:z.literal("update_delivery"),requestId:z.string().uuid(),deliveryId:z.string().uuid(),status:z.enum(["assigned","out_for_delivery","delivered","failed","cancelled"])}),
  z.object({action:z.literal("survey"),requestId:z.string().uuid(),rating:z.number().int().min(1).max(5),feedback:z.string().max(1000).default("")}),
  z.object({action:z.literal("digital_delivery"),requestId:z.string().uuid(),documentId:z.string().uuid()}),
  z.object({action:z.literal("finding"),requestId:z.string().uuid().optional(),title:z.string().trim().min(4).max(160),category:z.string().trim().min(2).max(60),description:z.string().trim().min(10).max(3000)}),
]);

export async function GET() {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({error:"Unauthorized"},{status:401});
  if (!context.villageId) return NextResponse.json({error:"Akun belum terhubung ke desa."},{status:400});
  const db = await createSupabaseServerClient();
  let query = db.from("service_requests").select("id,subject,service_type,status,reference_number,created_at,updated_at").eq("village_id",context.villageId).order("created_at",{ascending:false}).limit(100);
  if (context.role === "citizen") query = query.eq("applicant_id",context.userId);
  const {data:requests,error} = await query;
  if (error) return NextResponse.json({error:"Permohonan layanan tidak dapat dimuat."},{status:400});
  const ids = (requests ?? []).map(item=>item.id);
  const [events,pickups,deliveries,surveys,signatures,payments,findings,digitalDeliveries] = await Promise.all([
    ids.length ? db.from("service_tracking_events").select("id,request_id,event_type,title,description,visible_to_citizen,created_at").in("request_id",ids).order("created_at",{ascending:true}) : Promise.resolve({data:[],error:null}),
    ids.length ? db.from("service_pickup_schedules").select("id,request_id,pickup_at,notes,status").in("request_id",ids) : Promise.resolve({data:[],error:null}),
    ids.length ? db.from("service_delivery_tasks").select("id,request_id,delivery_address,status,scheduled_at,delivered_at").in("request_id",ids) : Promise.resolve({data:[],error:null}),
    ids.length ? db.from("service_satisfaction_surveys").select("id,request_id,rating,feedback,created_at").in("request_id",ids) : Promise.resolve({data:[],error:null}),
    ids.length ? db.from("service_electronic_signatures").select("id,request_id,status,provider").in("request_id",ids) : Promise.resolve({data:[],error:null}),
    ids.length ? db.from("service_payments").select("id,request_id,amount,currency,status,provider").in("request_id",ids) : Promise.resolve({data:[],error:null}),
    db.from("service_findings").select("id,title,category,description,status,created_at").eq("village_id",context.villageId).order("created_at",{ascending:false}).limit(50),
    db.from("service_digital_deliveries").select("id,request_id,document_id,status,created_at").eq("village_id",context.villageId).order("created_at",{ascending:false}).limit(100),
  ]);
  const {data:documents} = staffRoles.includes(context.role) ? await db.from("documents").select("id,title").eq("village_id",context.villageId).order("created_at",{ascending:false}).limit(100) : {data:[]};
  return NextResponse.json({data:requests ?? [],documents:documents ?? [],events:events.data ?? [],pickups:pickups.data ?? [],deliveries:deliveries.data ?? [],surveys:surveys.data ?? [],signatures:signatures.data ?? [],payments:payments.data ?? [],findings:findings.data ?? [],digitalDeliveries:digitalDeliveries.data ?? []});
}

export async function POST(request:Request) {
  const context = await getSessionContext();
  if (!context) return NextResponse.json({error:"Unauthorized"},{status:401});
  if (!context.villageId) return NextResponse.json({error:"Akun belum terhubung ke desa."},{status:400});
  const parsed = schema.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return NextResponse.json({error:"Data pelayanan tidak valid."},{status:400});
  const input = parsed.data;
  const db = await createSupabaseServerClient();
  const isStaff = staffRoles.includes(context.role);
  if (input.action === "finding") {
    if (input.requestId) { const {data:related}=await db.from("service_requests").select("id").eq("id",input.requestId).eq("village_id",context.villageId).maybeSingle(); if (!related) return NextResponse.json({error:"Permohonan terkait tidak ditemukan pada desa ini."},{status:404}); }
    const {data,error} = await db.from("service_findings").insert({village_id:context.villageId,reporter_id:context.userId,request_id:input.requestId ?? null,title:input.title,category:input.category,description:input.description}).select("id").single();
    if (error) return NextResponse.json({error:"Temuan gagal disimpan."},{status:400});
    return NextResponse.json({data},{status:201});
  }
  const {data:serviceRequest,error:requestError} = await db.from("service_requests").select("id,applicant_id,service_type,subject,status").eq("id",input.requestId).eq("village_id",context.villageId).maybeSingle();
  if (requestError || !serviceRequest) return NextResponse.json({error:"Permohonan tidak ditemukan."},{status:404});
  if (!isStaff && serviceRequest.applicant_id !== context.userId) return NextResponse.json({error:"Forbidden"},{status:403});

  if (input.action === "survey") {
    if (serviceRequest.status !== "completed") return NextResponse.json({error:"Survei tersedia setelah permohonan selesai."},{status:409});
    if (serviceRequest.applicant_id !== context.userId) return NextResponse.json({error:"Survei hanya dapat dikirim pemohon."},{status:403});
    const {data,error} = await db.from("service_satisfaction_surveys").insert({village_id:context.villageId,request_id:input.requestId,respondent_id:context.userId,rating:input.rating,feedback:input.feedback}).select("id").single();
    if (error) return NextResponse.json({error:error.code==="23505"?"Survei untuk permohonan ini sudah pernah dikirim.":"Survei gagal disimpan."},{status:400});
    return NextResponse.json({data},{status:201});
  }
  if (input.action === "pickup") {
    if (!["approved","completed"].includes(serviceRequest.status)) return NextResponse.json({error:"Jadwal pengambilan tersedia setelah permohonan disetujui."},{status:409});
    const {data,error} = await db.from("service_pickup_schedules").insert({village_id:context.villageId,request_id:input.requestId,applicant_id:serviceRequest.applicant_id,pickup_at:input.pickupAt,notes:input.notes}).select("id").single();
    if (error) return NextResponse.json({error:"Jadwal pengambilan gagal disimpan."},{status:400});
    return NextResponse.json({data},{status:201});
  }
  if (!isStaff) return NextResponse.json({error:"Aksi ini hanya dapat dilakukan petugas desa."},{status:403});
  if (input.action === "digital_delivery") {
    if (!isStaff) return NextResponse.json({error:"Hanya petugas desa yang dapat mengirim surat digital."},{status:403});
    if (!["approved","completed"].includes(serviceRequest.status)) return NextResponse.json({error:"Surat digital hanya dapat dikirim setelah permohonan disetujui."},{status:409});
    const {data:document}=await db.from("documents").select("id").eq("id",input.documentId).eq("village_id",context.villageId).maybeSingle();
    if (!document) return NextResponse.json({error:"Dokumen tidak ditemukan pada desa ini."},{status:404});
    const {data,error}=await db.from("service_digital_deliveries").insert({village_id:context.villageId,request_id:input.requestId,document_id:input.documentId,recipient_id:serviceRequest.applicant_id,delivered_by:context.userId}).select("id").single();
    if (error) return NextResponse.json({error:"Pengiriman surat digital gagal dicatat."},{status:400});
    return NextResponse.json({data},{status:201});
  }
  if (input.action === "event") {
    if (["approved","rejected"].includes(input.eventType) && !["village_admin","village_head","village_secretary"].includes(context.role)) return NextResponse.json({error:"Keputusan akhir hanya dapat dicatat pejabat berwenang."},{status:403});
    const {data,error} = await db.from("service_tracking_events").insert({village_id:context.villageId,request_id:input.requestId,event_type:input.eventType,title:input.title,description:input.description,visible_to_citizen:input.visibleToCitizen,actor_id:context.userId}).select("id").single();
    if (error) return NextResponse.json({error:"Aktivitas tracking gagal disimpan."},{status:400});
    const nextStatus:Record<string,string> = {verified:"in_review",revision_requested:"needs_revision",approved:"approved",rejected:"rejected",completed:"completed"};
    if (nextStatus[input.eventType]) {
      const {error:statusError}=await db.from("service_requests").update({status:nextStatus[input.eventType]}).eq("id",input.requestId).eq("village_id",context.villageId);
      if (statusError) return NextResponse.json({error:"Aktivitas tercatat, tetapi status permohonan gagal diperbarui."},{status:400});
    }
    return NextResponse.json({data},{status:201});
  }
  if (input.action === "update_delivery") {
    const {data:task}=await db.from("service_delivery_tasks").select("id,request_id").eq("id",input.deliveryId).eq("village_id",context.villageId).maybeSingle();
    if (!task || task.request_id !== input.requestId) return NextResponse.json({error:"Tugas pengantaran tidak ditemukan."},{status:404});
    const {data,error}=await db.from("service_delivery_tasks").update({status:input.status,delivered_at:input.status==="delivered"?new Date().toISOString():null,officer_id:context.userId}).eq("id",input.deliveryId).select("id").single();
    if (error) return NextResponse.json({error:"Status pengantaran gagal diperbarui."},{status:400});
    await db.from("service_tracking_events").insert({village_id:context.villageId,request_id:task.request_id,event_type:input.status==="delivered"?"delivered":input.status==="out_for_delivery"?"out_for_delivery":"delivery_assigned",title:"Status pengantaran: "+input.status.replaceAll("_"," "),actor_id:context.userId,visible_to_citizen:true});
    return NextResponse.json({data},{status:200});
  }
  if (input.action === "issue_qr") {
    if (!["village_admin","village_head","village_secretary"].includes(context.role)) return NextResponse.json({error:"Hanya pejabat berwenang yang dapat menerbitkan QR verifikasi."},{status:403});
    if (!["approved","completed"].includes(serviceRequest.status)) return NextResponse.json({error:"QR hanya dapat diterbitkan untuk permohonan yang disetujui atau selesai."},{status:409});
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const {error} = await db.from("service_document_verifications").insert({village_id:context.villageId,request_id:input.requestId,token_hash:tokenHash,register_number:input.registerNumber,document_title:input.documentTitle,created_by:context.userId});
    if (error) return NextResponse.json({error:"QR verifikasi gagal diterbitkan."},{status:400});
    const origin = new URL(request.url).origin;
    return NextResponse.json({data:{verificationUrl:origin+"/verifikasi-surat?token="+token}});
  }
  if (input.action === "delivery") {
    if (!["approved","completed"].includes(serviceRequest.status)) return NextResponse.json({error:"Pengantaran hanya dapat dibuat setelah permohonan disetujui."},{status:409});
    const {data,error} = await db.from("service_delivery_tasks").insert({village_id:context.villageId,request_id:input.requestId,applicant_id:serviceRequest.applicant_id,delivery_address:input.deliveryAddress,delivery_note:input.deliveryNote,scheduled_at:input.scheduledAt ?? null,status:"queued"}).select("id").single();
    if (error) return NextResponse.json({error:"Tugas pengantaran gagal dibuat."},{status:400});
    return NextResponse.json({data},{status:201});
  }
  return NextResponse.json({error:"Aksi tidak didukung."},{status:400});
}
