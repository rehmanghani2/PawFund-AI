import { NextRequest } from "next/server";

const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";

export async function GET(request: NextRequest) {
  const adminKey = request.headers.get("x-admin-api-key");
  if (!adminKey) {
    return Response.json({ detail: "Admin API key is required." }, { status: 401 });
  }

  try {
    const upstream = await fetch(
      new URL("/api/v1/admin/shelters/pending", API_BASE_URL),
      {
        headers: { "X-Admin-API-Key": adminKey },
        cache: "no-store",
      },
    );
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "application/json",
      },
    });
  } catch {
    return Response.json(
      { detail: "The backend admin service is unavailable." },
      { status: 502 },
    );
  }
}
