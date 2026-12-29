import { NextRequest } from "next/server";

const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";

type RouteContext = {
  params: Promise<{ shelterId: string }>;
};

export async function PATCH(request: NextRequest, context: RouteContext) {
  const adminKey = request.headers.get("x-admin-api-key");
  if (!adminKey) {
    return Response.json({ detail: "Admin API key is required." }, { status: 401 });
  }

  const { shelterId } = await context.params;
  if (!shelterId || shelterId.includes("/")) {
    return Response.json({ detail: "Invalid shelter identifier." }, { status: 400 });
  }

  let payload: { application_status?: "approved" | "rejected" };
  try {
    payload = await request.json();
  } catch {
    return Response.json({ detail: "A valid JSON body is required." }, { status: 400 });
  }

  if (!["approved", "rejected"].includes(payload.application_status ?? "")) {
    return Response.json(
      { detail: "Application status must be approved or rejected." },
      { status: 422 },
    );
  }

  try {
    const upstream = await fetch(
      new URL(
        `/api/v1/admin/shelters/${encodeURIComponent(shelterId)}/review`,
        API_BASE_URL,
      ),
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-API-Key": adminKey,
        },
        body: JSON.stringify(payload),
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
