import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const budgetSchema = z.object({
  fiscalYear: z.coerce.number().int().min(2000).max(2200),
  code: z.string().trim().min(2).max(30),
  name: z.string().trim().min(2).max(160),
  category: z.enum(["revenue","expenditure","financing"]),
  budgetAmount: z.coerce.number().finite().min(0).max(9999999999999999),
  notes: z.string().max(2000).optional().default(""),
});
const transactionSchema = z.object({
  transactionType: z.enum(["income","expense"]),
  category: z.string().trim().min(2).max(100),
  description: z.string().trim().min(3).max(500),
  amount: z.coerce.number().finite().positive().max(9999999999999999),
  occurredOn: z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/),
  budgetId: z.string().uuid().nullable().optional(),
  receiptReference: z.string().trim().max(240).optional().default(""),
});
const canCreate = ["village_admin","village_secretary","operator"];
const canApprove = ["village_admin","village_head"];

export async function GET(request: Request) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !["village_admin","village_head","village_secretary","operator"].includes(c.role)) {
    return NextResponse.json({ error: "Akses keuangan desa tidak diizinkan." }, { status: 403 });
  }
  const db = await createSupabaseServerClient();
  const url = new URL(request.url);
  const yearValue = Number(url.searchParams.get("year") ?? new Date().getFullYear());
  const year = Number.isInteger(yearValue) && yearValue >= 2000 && yearValue <= 2200 ? yearValue : new Date().getFullYear();
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;
  const [budgetsResult, transactionsResult] = await Promise.all([
    db.from("village_finance_budgets").select("id,fiscal_year,code,name,category,budget_amount,notes,created_at").eq("village_id",c.villageId).eq("fiscal_year",year).order("category").order("code").limit(500),
    db.from("village_finance_transactions").select("id,budget_id,transaction_number,transaction_type,category,description,amount,occurred_on,status,receipt_reference,decision_note,created_at").eq("village_id",c.villageId).gte("occurred_on",from).lte("occurred_on",to).order("occurred_on",{ascending:false}).limit(1000),
  ]);
  if (budgetsResult.error || transactionsResult.error) return NextResponse.json({ error: "Data keuangan belum dapat dimuat." }, { status: 400 });
  const budgets = budgetsResult.data ?? [];
  const transactions = transactionsResult.data ?? [];
  const approved = transactions.filter(row => row.status === "approved");
  const income = approved.filter(row => row.transaction_type === "income").reduce((sum,row)=>sum+Number(row.amount),0);
  const expense = approved.filter(row => row.transaction_type === "expense").reduce((sum,row)=>sum+Number(row.amount),0);
  const budgetTotal = budgets.filter(row=>row.category==="expenditure").reduce((sum,row)=>sum+Number(row.budget_amount),0);
  const pending = transactions.filter(row=>row.status==="submitted").length;
  if (url.searchParams.get("format") === "csv") {
    const quote = (value: unknown) => '"' + String(value ?? "").replaceAll('"','""') + '"';
    const lines = ["Nomor,Tanggal,Jenis,Kategori,Uraian,Nominal,Status", ...transactions.map(row => [row.transaction_number,row.occurred_on,row.transaction_type,row.category,row.description,row.amount,row.status].map(quote).join(","))];
    return new Response("\uFEFF"+lines.join("\r\n"),{headers:{"content-type":"text/csv; charset=utf-8","content-disposition":`attachment; filename="keuangan-desa-${year}.csv"`}});
  }
  return NextResponse.json({ year, budgets, transactions, summary:{budgetTotal,income,expense,balance:income-expense,pending} });
}

export async function POST(request: Request) {
  const c = await getSessionContext();
  if (!c) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!c.villageId || !canCreate.includes(c.role)) return NextResponse.json({ error: "Role tidak memiliki izin mencatat keuangan." }, { status: 403 });
  const body = await request.json().catch(()=>null) as Record<string,unknown>|null;
  if (!body) return NextResponse.json({error:"Data formulir tidak valid."},{status:400});
  const db = await createSupabaseServerClient();
  if (body.kind === "budget") {
    if (c.role === "operator") return NextResponse.json({error:"Hanya Admin Desa atau Sekretaris Desa yang dapat mengelola anggaran."},{status:403});
    const parsed = budgetSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({error:"Periksa kembali data anggaran."},{status:400});
    const input=parsed.data;
    const {data,error}=await db.from("village_finance_budgets").insert({village_id:c.villageId,fiscal_year:input.fiscalYear,code:input.code,name:input.name,category:input.category,budget_amount:input.budgetAmount,notes:input.notes,created_by:c.userId}).select("id,fiscal_year,code,name,category,budget_amount,notes,created_at").single();
    if(error)return NextResponse.json({error:error.code==="23505"?"Kode anggaran sudah digunakan pada tahun tersebut.":"Anggaran gagal disimpan."},{status:400});
    return NextResponse.json({data},{status:201});
  }
  const parsed=transactionSchema.safeParse(body);
  if(!parsed.success)return NextResponse.json({error:"Periksa kembali data transaksi."},{status:400});
  const input=parsed.data;
  if(input.budgetId){
    const {data:budget}=await db.from("village_finance_budgets").select("id,category").eq("id",input.budgetId).eq("village_id",c.villageId).maybeSingle();
    if(!budget)return NextResponse.json({error:"Pos anggaran tidak ditemukan pada desa ini."},{status:400});
    if((input.transactionType==="income"&&budget.category!=="revenue")||(input.transactionType==="expense"&&budget.category!=="expenditure"))return NextResponse.json({error:"Jenis transaksi tidak sesuai kategori anggaran."},{status:400});
  }
  const number=`TRX-${input.occurredOn.replaceAll("-","")}-${crypto.randomUUID().slice(0,8).toUpperCase()}`;
  const {data,error}=await db.from("village_finance_transactions").insert({village_id:c.villageId,budget_id:input.budgetId??null,transaction_number:number,transaction_type:input.transactionType,category:input.category,description:input.description,amount:input.amount,occurred_on:input.occurredOn,receipt_reference:input.receiptReference||null,created_by:c.userId}).select("id,transaction_number,transaction_type,category,description,amount,occurred_on,status,receipt_reference").single();
  if(error)return NextResponse.json({error:"Transaksi gagal disimpan."},{status:400});
  return NextResponse.json({data},{status:201});
}

export async function PATCH(request: Request) {
  const c=await getSessionContext();
  if(!c)return NextResponse.json({error:"Unauthorized"},{status:401});
  if(!c.villageId||!canApprove.includes(c.role))return NextResponse.json({error:"Hanya Admin Desa atau Kepala Desa yang dapat memutuskan transaksi."},{status:403});
  const schema=z.object({id:z.string().uuid(),status:z.enum(["approved","rejected"]),decisionNote:z.string().max(500).optional().default("")});
  const parsed=schema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return NextResponse.json({error:"Keputusan transaksi tidak valid."},{status:400});
  const db=await createSupabaseServerClient();
  const {data:existing}=await db.from("village_finance_transactions").select("id,status").eq("id",parsed.data.id).eq("village_id",c.villageId).maybeSingle();
  if(!existing)return NextResponse.json({error:"Transaksi tidak ditemukan."},{status:404});
  if(existing.status!=="submitted")return NextResponse.json({error:"Transaksi ini sudah diputuskan."},{status:409});
  const {data,error}=await db.from("village_finance_transactions").update({status:parsed.data.status,decision_note:parsed.data.decisionNote,approved_by:c.userId,approved_at:new Date().toISOString()}).eq("id",parsed.data.id).eq("village_id",c.villageId).eq("status","submitted").select("id,status,decision_note,approved_at").maybeSingle();
  if(error||!data)return NextResponse.json({error:"Keputusan transaksi gagal disimpan."},{status:400});
  return NextResponse.json({data});
}
