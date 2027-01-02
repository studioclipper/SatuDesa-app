import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/server";
import { EconomyWelfareWorkspace } from "@/components/portal/economy-welfare-workspace";
export default async function EconomyWelfarePage(){
 const context=await requireSession();
 if(context.role!=="citizen"&&!["village_admin","village_head","village_secretary","operator"].includes(context.role))redirect("/dashboard");
 return <EconomyWelfareWorkspace context={context}/>;
}
