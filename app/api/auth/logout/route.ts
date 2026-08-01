import { NextRequest, NextResponse } from "next/server";
import { EnvironmentHelper } from "@/lib/environment-utils";

const getBaseUrl = () => EnvironmentHelper.getApiBaseUrl().replace(/\/$/, "");

export async function POST(request: NextRequest) {
  const refreshToken = request.cookies.get("refresh_token")?.value ?? null;
  const response = NextResponse.json({ success: true, data: null });

  if (refreshToken) {
    await fetch(`${getBaseUrl()}/auth/logout`, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        Authorization: `Bearer ${refreshToken}`,
      },
    }).catch(() => undefined);
  }

  response.cookies.delete("refresh_token");
  return response;
}
