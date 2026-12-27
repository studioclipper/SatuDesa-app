import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type");
  const nextParam = params.get("next");

  // Registration verification must always continue to password creation.
  // Accept only local paths to prevent open redirects.
  const next =
    nextParam?.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/auth/set-password";

  const fail = () =>
    NextResponse.redirect(new URL("/login?error=verification", request.url));

  try {
    const supabase = await createSupabaseServerClient();

    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error || !data.user?.email_confirmed_at) return fail();
      return NextResponse.redirect(new URL(next, request.url));
    }

    // Support Supabase email templates that pass token_hash/type instead of
    // the PKCE ?code= callback. This is common with customized confirmation links.
    if (tokenHash && (type === "email" || type === "signup")) {
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: type === "signup" ? "signup" : "email",
      });
      if (error || !data.user?.email_confirmed_at) return fail();
      return NextResponse.redirect(new URL(next, request.url));
    }

    return fail();
  } catch {
    return fail();
  }
}
