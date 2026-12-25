import { NextResponse } from "next/server";

const specification = {
  openapi: "3.1.0",
  info: {
    title: "SatuDesa API",
    version: "1.0.0",
    description: "Versioned API for the SatuDesa village government platform.",
  },
  servers: [{ url: "/api/v1" }],
  paths: {
    "/health": {
      get: {
        summary: "Health check",
        operationId: "getApiHealth",
        responses: {
          "200": {
            description: "API is available",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string", const: "ok" },
                    service: { type: "string" },
                    version: { type: "string" },
                    timestamp: { type: "string", format: "date-time" },
                  },
                  required: ["status", "service", "version", "timestamp"],
                },
              },
            },
          },
        },
      },
    },
  },
};

export function GET() {
  return NextResponse.json(specification);
}
