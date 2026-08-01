import { NextRequest, NextResponse } from "next/server";
import { EnvironmentHelper } from "@/lib/environment-utils";

const getBaseUrl = () => EnvironmentHelper.getApiBaseUrl().replace(/\/$/, "");
const isSecure = process.env.NODE_ENV === "production";

function getPayloadData(payload: any) {
  if (!payload || typeof payload !== "object") {
    return {} as Record<string, unknown>;
  }

  return payload.data && typeof payload.data === "object"
    ? payload.data
    : payload;
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const upstreamResponse = await fetch(`${getBaseUrl()}/auth/login`, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const responseText = await upstreamResponse.text();
  let parsedBody: Record<string, unknown> | null = null;

  try {
    parsedBody = responseText ? JSON.parse(responseText) : null;
  } catch {
    parsedBody = null;
  }

  const payload = getPayloadData(parsedBody);
  const accessToken =
    (payload as any)?.access_token ?? (parsedBody as any)?.access_token ?? null;
  const refreshToken =
    (payload as any)?.refresh_token ??
    (parsedBody as any)?.refresh_token ??
    null;
  const user = (payload as any)?.user ?? (parsedBody as any)?.user ?? null;

  const response = NextResponse.json(
    {
      success: upstreamResponse.ok,
      data: {
        user,
        access_token: accessToken,
        refresh_token: refreshToken,
      },
    },
    { status: upstreamResponse.status },
  );

  if (refreshToken) {
    response.cookies.set({
      name: "refresh_token",
      value: refreshToken,
      httpOnly: true,
      secure: isSecure,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }

  const setCookieHeaders = upstreamResponse.headers.getSetCookie?.() ?? [];
  setCookieHeaders.forEach((cookie) =>
    response.headers.append("set-cookie", cookie),
  );

  return response;
}
