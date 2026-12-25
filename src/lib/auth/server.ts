import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { roleHomes, type AppRole } from "./roles";

export type MembershipOption = {
  id: string;
  villageId: string;
  villageName: string;
  role: AppRole;
  territoryId: string | null;
};

export type SessionContext = {
  userId: string;
  email: string;
  fullName: string;
  role: AppRole;
  villageId: string | null;
  villageName: string | null;
  territoryId: string | null;
  membershipId: string | null;
  memberships: MembershipOption[];
};

export async function getSessionContext(): Promise<SessionContext | null> {
  const db = await createSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: platformAdmin }, { data: memberships }] = await Promise.all([
    db.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    db.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle(),
    db.from("village_memberships")
      .select("id,village_id,role,territory_id,villages(name)")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("created_at", { ascending: true }),
  ]);

  const fullName = profile?.full_name ?? user.email ?? "Pengguna";
  if (platformAdmin) {
    return {
      userId: user.id,
      email: user.email ?? "",
      fullName: profile?.full_name ?? user.email ?? "Superadmin",
      role: "platform_admin",
      villageId: null,
      villageName: null,
      territoryId: null,
      membershipId: null,
      memberships: (memberships ?? []).map((membership) => {
        const village = Array.isArray(membership.villages) ? membership.villages[0] : membership.villages;
        return {
          id: membership.id,
          villageId: membership.village_id,
          villageName: village?.name ?? "Desa",
          role: membership.role as AppRole,
          territoryId: membership.territory_id ?? null,
        };
      }),
    };
  }

  const options: MembershipOption[] = (memberships ?? []).map((membership) => {
    const village = Array.isArray(membership.villages) ? membership.villages[0] : membership.villages;
    return {
      id: membership.id,
      villageId: membership.village_id,
      villageName: village?.name ?? "Desa",
      role: membership.role as AppRole,
      territoryId: membership.territory_id ?? null,
    };
  });
  if (options.length === 0) return null;

  const cookieStore = await cookies();
  const selectedId = cookieStore.get("satudesa-membership")?.value;
  const selected = options.find((option) => option.id === selectedId) ?? options[0];

  return {
    userId: user.id,
    email: user.email ?? "",
    fullName,
    role: selected.role,
    villageId: selected.villageId,
    villageName: selected.villageName,
    territoryId: selected.territoryId,
    membershipId: selected.id,
    memberships: options,
  };
}

export async function requireSession() {
  const context = await getSessionContext();
  if (!context) redirect("/login");
  return context;
}

export async function requireRole(allowed: AppRole[]) {
  const context = await requireSession();
  if (!allowed.includes(context.role)) redirect(roleHomes[context.role]);
  return context;
}