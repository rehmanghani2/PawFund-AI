import { NextRequest } from "next/server";

const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function proxyRequest(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const [resource, ...rest] = path;

  const backendPath =
    resource === "campaigns"
      ? `/api/v1/campaigns${rest.length ? `/${rest.join("/")}` : ""}`
      : resource === "donations"
        ? `/api/v1/donations${rest.length ? `/${rest.join("/")}` : ""}`
        : resource === "insights"
          ? `/api/v1/insights/${rest.join("/")}`
          : resource === "animals"
            ? `/api/v1/animals${rest.length ? `/${rest.join("/")}` : ""}`
            : `/api/v1/shelters/${path.join("/")}`;

  const target = new URL(backendPath, API_BASE_URL);
  target.search = request.nextUrl.search;

  const headers = new Headers();
  const authorization = request.headers.get("authorization");
  const contentType = request.headers.get("content-type");

  if (authorization) headers.set("authorization", authorization);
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
  if (upstreamContentType) {
    responseHeaders.set("content-type", upstreamContentType);
  }

  return new Response(
    upstream.status === 204 ? null : await upstream.text(),
    {
      status: upstream.status,
      headers: responseHeaders,
    },
  );
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
