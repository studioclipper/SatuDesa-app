import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "satudesa-api",
    version: "v1",
    timestamp: new Date().toISOString(),
  });
}
