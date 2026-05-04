import { deleteCookie, getCookie, setCookie } from "cookies-next";

const COOKIE_OPTS = { path: "/", sameSite: "lax", secure: false } as const;

export function setAuthCookies(
  isLoggedIn: boolean,
  accessToken?: string | null,
  refreshToken?: string | null,
) {
  setCookie("auth_session_flag", isLoggedIn, COOKIE_OPTS);

  if (accessToken) {
    setCookie("access_token", accessToken, COOKIE_OPTS);
  } else {
    deleteCookie("access_token");
  }

  if (refreshToken) {
    setCookie("auth_refresh_token", refreshToken, COOKIE_OPTS);
  } else {
    deleteCookie("auth_refresh_token");
  }
}

export function clearAuthCookies() {
  deleteCookie("auth_session_flag");
  deleteCookie("access_token");
  deleteCookie("auth_user");
  deleteCookie("auth_refresh_token");
}

export function getAuthSessionFlag() {
  return getCookie("auth_session_flag");
}

export function setAccessTokenCookie(token: string) {
  setCookie("access_token", token, COOKIE_OPTS);
}

export function getAccessTokenCookie(): string | null {
  return (getCookie("access_token") as string) ?? null;
}

export function getAuthUser() {
  const rawUser = getCookie("auth_user");
  try {
    return rawUser ? JSON.parse(rawUser as string) : null;
  } catch (error) {
    console.error("Failed to parse auth_user cookie:", error);
    return null;
  }
}

export function setRefreshTokenCookie(token: string) {
  setCookie("auth_refresh_token", token, COOKIE_OPTS);
}

export function getRefreshTokenCookie(): string | null {
  return (getCookie("auth_refresh_token") as string) ?? null;
}
