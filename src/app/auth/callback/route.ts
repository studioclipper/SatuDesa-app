import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type");
  const nextParam = params.get("next");

  // Only allow local destinations to prevent open redirects.
  const next =
    nextParam?.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/auth/set-password";
  const isPasswordRecovery = next === "/reset-password" || type === "recovery";

  const fail = () =>
    NextResponse.redirect(new URL("/login?error=verification", request.url));

  try {
    const supabase = await createSupabaseServerClient();

    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error || !data.user) return fail();

      // A verified PKCE code is sufficient for recovery. Signup confirmation
      // continues to require a confirmed email before password creation.
      if (!isPasswordRecovery && !data.user.email_confirmed_at) return fail();

      return NextResponse.redirect(new URL(next, request.url));
    }

    if (
      tokenHash &&
      (type === "recovery" ||
        type === "email" ||
        type === "signup")
    ) {
      const otpType =
        type === "recovery" ? "recovery" : type === "signup" ? "signup" : "email";
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: otpType,
      });

      if (error || !data.user) return fail();
      if (!isPasswordRecovery && !data.user.email_confirmed_at) return fail();

      return NextResponse.redirect(new URL(next, request.url));
    }

    return fail();
  } catch (error) {
    console.error("[auth/callback] Verification callback failed", {
      message: error instanceof Error ? error.message : "Unknown error",
      type,
      hasCode: Boolean(code),
      hasTokenHash: Boolean(tokenHash),
    });
    return fail();
  }
}
