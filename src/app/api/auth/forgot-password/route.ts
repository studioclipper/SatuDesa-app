import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({ email: z.string().trim().email() });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Alamat email tidak valid." },
      { status: 400 },
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const configuredBaseUrl = process.env.NEXT_PUBLIC_APP_URL;
    const baseUrl = configuredBaseUrl
      ? new URL(configuredBaseUrl)
      : new URL(req.url);
    const redirectTo = new URL(
      "/auth/callback?next=%2Freset-password",
      baseUrl,
    ).toString();

    const { error } = await supabase.auth.resetPasswordForEmail(
      parsed.data.email,
      { redirectTo },
    );

    if (error) {
      // Never log the submitted email or auth tokens.
      console.error("[auth/forgot-password] Supabase request failed", {
        name: error.name,
        status: error.status,
        code: error.code,
        message: error.message,
      });
      return NextResponse.json(
        {
          error:
            "Tautan pemulihan belum dapat dikirim. Periksa konfigurasi email atau coba kembali beberapa saat lagi.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[auth/forgot-password] Unexpected server error", {
      message:
        error instanceof Error ? error.message : "Unknown server error",
    });
    return NextResponse.json(
      { error: "Layanan pemulihan sedang bermasalah. Silakan coba kembali." },
      { status: 500 },
    );
  }
}
