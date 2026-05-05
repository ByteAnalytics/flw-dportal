import { deleteCookie, getCookie } from "cookies-next";

export function clearAuthCookies() {
  deleteCookie("auth_session_flag");
  deleteCookie("auth_csrf_token");
  deleteCookie("access_token");
  deleteCookie("auth_refresh_token");
}

export function getAuthSessionFlag() {
  return getCookie("auth_session_flag");
}

export function getCsrfTokenCookie(): string | null {
  return (getCookie("auth_csrf_token") as string) ?? null;
}
