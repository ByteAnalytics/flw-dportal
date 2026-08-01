import { NextRequest, NextResponse } from "next/server";
import { EnvironmentHelper } from "@/lib/environment-utils";

const getBaseUrl = () => EnvironmentHelper.getApiBaseUrl().replace(/\/$/, "");
const isSecure = process.env.NODE_ENV === "production";

function getPayloadData(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== "object") {
    return {};
  }

  const record = payload as Record<string, unknown>;
  return record.data && typeof record.data === "object"
    ? (record.data as Record<string, unknown>)
    : record;
}

export async function POST(request: NextRequest) {
  const refreshToken = request.cookies.get("refresh_token")?.value ?? null;

  if (!refreshToken) {
    const response = NextResponse.json(
      { success: false, message: "Missing refresh token" },
      { status: 401 },
    );
    response.cookies.delete("refresh_token");
    return response;
  }

  const upstreamResponse = await fetch(`${getBaseUrl()}/auth/refresh`, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      Authorization: `Bearer ${refreshToken}`,
    },
  });

  const responseText = await upstreamResponse.text();
  let parsedBody: Record<string, unknown> | null = null;

  try {
    parsedBody = responseText ? JSON.parse(responseText) : null;
  } catch {
    parsedBody = null;
  }

  if (!upstreamResponse.ok) {
    const response = NextResponse.json(
      { success: false, message: "Refresh failed" },
      { status: upstreamResponse.status },
    );
    response.cookies.delete("refresh_token");
    return response;
  }

  const payload = getPayloadData(parsedBody);
  const accessToken =
    (payload.accessToken as string | undefined) ??
    (payload.access_token as string | undefined) ??
    null;
  const nextRefreshToken =
    (payload.refreshToken as string | undefined) ??
    (payload.refresh_token as string | undefined) ??
    refreshToken;
  const user = payload.user ?? null;

  const response = NextResponse.json(
    { success: true, data: { user, accessToken } },
    { status: 200 },
  );

  response.cookies.set({
    name: "refresh_token",
    value: nextRefreshToken,
    httpOnly: true,
    secure: isSecure,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
