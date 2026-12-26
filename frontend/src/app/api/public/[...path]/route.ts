import { NextRequest } from "next/server";

const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function proxyPublicRequest(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;

  let backendPath: string;
  if (path[0] === "campaigns" && path.length >= 2) {
    backendPath = `/api/v1/campaigns/${path.slice(1).join("/")}`;
  } else if (path[0] === "campaigns" && path.length === 1) {
    backendPath = "/api/v1/campaigns";
  } else if (path[0] === "donations" && path.length === 1) {
    backendPath = "/api/v1/donations";
  } else {
    return Response.json({ detail: "Not found" }, { status: 404 });
  }

  const target = new URL(backendPath, API_BASE_URL);
  target.search = request.nextUrl.search;

  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  const hasBody = !["GET", "HEAD"].includes(request.method);
  const upstream = await fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? await request.text() : undefined,
    cache: "no-store",
  });

  const responseHeaders = new Headers();
  const upstreamContentType = upstream.headers.get("content-type");
  if (upstreamContentType) responseHeaders.set("content-type", upstreamContentType);

  return new Response(
    upstream.status === 204 ? null : await upstream.text(),
    { status: upstream.status, headers: responseHeaders },
  );
}

export const GET = proxyPublicRequest;
export const POST = proxyPublicRequest;
