import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const tables = {
 businesses: "village_businesses",
 products: "village_products",
 bumdes: "village_bumdes_units",
 welfare: "village_welfare_programs",
 beneficiaries: "village_welfare_beneficiaries",
 potentials: "village_economic_potentials",
 empowerment: "village_empowerment_programs",
 jobs: "village_job_posts",
} as const;
type ModuleKey = keyof typeof tables;
const staff = ["village_admin","village_head","village_secretary","operator"];
const writers = ["village_admin","village_secretary","operator"];
const schemas: Record<ModuleKey,z.ZodType<Record<string,unknown>>> = {
 businesses: z.object({name:z.string().trim().min(2).max(160),category:z.string().trim().min(2).max(80),description:z.string().max(3000).default(""),address:z.string().max(500).default(""),contact_phone:z.string().max(40).default(""),legal_status:z.enum(["not_registered","nib","pirt","halal","other"]).default("not_registered"),monthly_revenue:z.coerce.number().min(0).max(999999999999),employee_count:z.coerce.number().int().min(0).max(100000),status:z.enum(["draft","active","needs_review","inactive"]).default("active")}),
 products: z.object({name:z.string().trim().min(2).max(160),category:z.string().trim().min(2).max(80),description:z.string().max(3000).default(""),price:z.coerce.number().min(0).max(999999999999),stock:z.coerce.number().int().min(0).max(1000000),contact_phone:z.string().max(40).default(""),image_url:z.string().url().max(2000).optional().or(z.literal("")),status:z.enum(["draft","published","inactive","sold_out"]).default("draft")}),
 bumdes: z.object({name:z.string().trim().min(2).max(160),business_type:z.string().trim().min(2).max(100),manager_name:z.string().max(160).default(""),contact_phone:z.string().max(40).default(""),capital:z.coerce.number().min(0).max(999999999999),revenue:z.coerce.number().min(0).max(999999999999),expenses:z.coerce.number().min(0).max(999999999999),notes:z.string().max(3000).default(""),status:z.enum(["active","inactive","developing"]).default("active")}),
 welfare: z.object({name:z.string().trim().min(3).max(160),category:z.string().trim().min(2).max(80),source:z.string().max(160).default(""),description:z.string().max(3000).default(""),starts_on:z.string().optional().or(z.literal("")),ends_on:z.string().optional().or(z.literal("")),quota:z.coerce.number().int().min(0).max(1000000),status:z.enum(["draft","active","closed","completed"]).default("draft")}),
 beneficiaries: z.object({program_id:z.string().uuid(),resident_id:z.string().uuid().optional().or(z.literal("")),family_id:z.string().uuid().optional().or(z.literal("")),eligibility_note:z.string().max(2000).default(""),status:z.enum(["proposed","verified","approved","received","rejected"]).default("proposed"),verification_note:z.string().max(2000).default("")}).refine(v=>Boolean(v.resident_id||v.family_id)),
 potentials: z.object({title:z.string().trim().min(3).max(160),category:z.string().trim().min(2).max(80),description:z.string().max(3000).default(""),location:z.string().max(300).default(""),estimated_value:z.coerce.number().min(0).max(999999999999),status:z.enum(["draft","published","developing","inactive"]).default("draft")}),
 empowerment: z.object({title:z.string().trim().min(3).max(160),category:z.string().trim().min(2).max(80),description:z.string().max(3000).default(""),organizer:z.string().max(160).default(""),starts_on:z.string().optional().or(z.literal("")),ends_on:z.string().optional().or(z.literal("")),capacity:z.coerce.number().int().min(0).max(1000000),status:z.enum(["planned","open","ongoing","completed","cancelled"]).default("planned")}),
 jobs: z.object({title:z.string().trim().min(3).max(160),employer:z.string().trim().min(2).max(160),description:z.string().max(3000).default(""),employment_type:z.enum(["full_time","part_time","contract","internship","training"]).default("full_time"),location:z.string().max(300).default(""),contact_phone:z.string().max(40).default(""),closes_on:z.string().optional().or(z.literal("")),status:z.enum(["draft","published","closed","filled"]).default("draft")}),
};
const labels: Record<ModuleKey,string> = {businesses:"UMKM",products:"Produk desa",bumdes:"BUMDes",welfare:"Program bantuan",beneficiaries:"Penerima bantuan",potentials:"Potensi ekonomi",empowerment:"Pemberdayaan",jobs:"Lowongan kerja"};
function moduleKey(value: string | null): ModuleKey | null { return value && Object.prototype.hasOwnProperty.call(tables,value) ? value as ModuleKey : null; }

export async function GET(request: Request) {
 const c=await getSessionContext(); if(!c)return NextResponse.json({error:"Unauthorized"},{status:401});
 if(!c.villageId)return NextResponse.json({error:"Pilih desa terlebih dahulu."},{status:403});
 const db=await createSupabaseServerClient(); const url=new URL(request.url); const key=moduleKey(url.searchParams.get("module"));
 if(c.role==="citizen" && key && !["products","jobs","potentials"].includes(key))return NextResponse.json({error:"Modul ini hanya tersedia bagi petugas desa."},{status:403});
 if(key){
  const publicColumns:Record<ModuleKey,string>={businesses:"id,name,category,description,address,contact_phone,legal_status,monthly_revenue,employee_count,status,created_at",products:"id,name,category,description,price,stock,image_url,contact_phone,status,created_at",bumdes:"id,name,business_type,manager_name,contact_phone,capital,revenue,expenses,notes,status,created_at",welfare:"id,name,category,source,description,starts_on,ends_on,quota,status,created_at",beneficiaries:"id,program_id,resident_id,family_id,eligibility_note,status,verification_note,distributed_at,created_at",potentials:"id,title,category,description,location,estimated_value,status,created_at",empowerment:"id,title,category,description,organizer,starts_on,ends_on,capacity,status,created_at",jobs:"id,title,employer,description,employment_type,location,contact_phone,closes_on,status,created_at"};
  const columns=c.role==="citizen"?({products:"id,name,category,description,price,stock,image_url,contact_phone,status,created_at",jobs:"id,title,employer,description,employment_type,location,contact_phone,closes_on,status,created_at",potentials:"id,title,category,description,location,estimated_value,status,created_at"} as Record<string,string>)[key]:publicColumns[key];
  const query=db.from(tables[key]).select(columns).eq("village_id",c.villageId).order("created_at",{ascending:false}).limit(300);
  const {data,error}=await query;
  if(error)return NextResponse.json({error:"Data "+labels[key].toLowerCase()+" belum dapat dimuat."},{status:400});
  return NextResponse.json({data:data??[]});
 }
 if(c.role==="citizen")return NextResponse.json({error:"Ringkasan ekonomi hanya tersedia bagi petugas desa."},{status:403});
 if(!staff.includes(c.role))return NextResponse.json({error:"Akses tidak diizinkan."},{status:403});
 const counts=await Promise.all(Object.entries(tables).map(async([name,table])=>{const {count,error}=await db.from(table).select("id",{count:"exact",head:true}).eq("village_id",c.villageId!);return [name,error?0:count??0] as const;}));
 const summary=Object.fromEntries(counts) as Record<string,number>;
 if(url.searchParams.get("format")==="csv"){const quote=(value:unknown)=>\x27"\x27+String(value??"").replaceAll(\x27"\x27,\x27""\x27)+\x27"\x27;const lines=["Modul,Jumlah",...Object.entries(summary).map(([name,count])=>[name,count].map(quote).join(","))];return new Response("\\uFEFF"+lines.join("\\r\\n"),{headers:{"content-type":"text/csv; charset=utf-8","content-disposition":\x27attachment; filename="laporan-ekonomi-desa.csv"\x27}});}
 return NextResponse.json({data:summary});
}
export async function POST(request: Request) {
 const c=await getSessionContext(); if(!c)return NextResponse.json({error:"Unauthorized"},{status:401});
 if(!c.villageId||!writers.includes(c.role))return NextResponse.json({error:"Anda tidak memiliki izin menambah data ekonomi desa."},{status:403});
 const body=await request.json().catch(()=>null) as Record<string,unknown>|null;
 if(!body||typeof body.module!=="string")return NextResponse.json({error:"Formulir tidak valid."},{status:400});
 const key=moduleKey(body.module); if(!key)return NextResponse.json({error:"Modul tidak dikenal."},{status:400});
 if(key==="beneficiaries"&&c.role==="operator")return NextResponse.json({error:"Verifikasi penerima bantuan memerlukan Admin atau Sekretaris Desa."},{status:403});
 const parsed=schemas[key].safeParse(body.data);
 if(!parsed.success)return NextResponse.json({error:"Periksa kembali isian "+labels[key].toLowerCase()+"."},{status:400});
 const payload:Record<string,unknown>={...parsed.data,village_id:c.villageId,created_by:c.userId};
 for(const field of ["starts_on","ends_on","closes_on","image_url","resident_id","family_id"]){if(payload[field]==="")payload[field]=null;}
 if(["products","jobs","potentials"].includes(key))payload.status="draft";
 const db=await createSupabaseServerClient();
 const {data,error}=await db.from(tables[key]).insert(payload).select("*").single();
 if(error)return NextResponse.json({error:error.code==="23503"?"Referensi data tidak ditemukan pada desa ini.":"Data gagal disimpan. Periksa relasi dan isian."},{status:400});
 return NextResponse.json({data},{status:201});
}
export async function PATCH(request: Request) {
 const c=await getSessionContext(); if(!c)return NextResponse.json({error:"Unauthorized"},{status:401});
 if(!c.villageId||!["village_admin","village_head","village_secretary"].includes(c.role))return NextResponse.json({error:"Hanya pejabat desa yang dapat memverifikasi atau mengubah status."},{status:403});
 const parsed=z.object({module:z.enum(["businesses","products","bumdes","welfare","beneficiaries","potentials","empowerment","jobs"]),id:z.string().uuid(),status:z.string().min(2).max(30),verification_note:z.string().max(2000).optional()}).safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Perubahan status tidak valid."},{status:400});
 const key=parsed.data.module; const allowed:Record<ModuleKey,string[]>={businesses:["active","needs_review","inactive"],products:["published","inactive","sold_out"],bumdes:["active","inactive","developing"],welfare:["active","closed","completed"],beneficiaries:["verified","approved","received","rejected"],potentials:["published","developing","inactive"],empowerment:["open","ongoing","completed","cancelled"],jobs:["published","closed","filled"]};
 if(!allowed[key].includes(parsed.data.status))return NextResponse.json({error:"Status tidak didukung."},{status:400});
 const update:Record<string,unknown>={status:parsed.data.status}; if(key==="beneficiaries"){update.verification_note=parsed.data.verification_note??"";if(parsed.data.status==="received")update.distributed_at=new Date().toISOString();}
 const db=await createSupabaseServerClient(); const {data,error}=await db.from(tables[key]).update(update).eq("id",parsed.data.id).eq("village_id",c.villageId).select("*").maybeSingle();
 if(error||!data)return NextResponse.json({error:"Data tidak ditemukan atau status gagal diperbarui."},{status:400});
 return NextResponse.json({data});
}
