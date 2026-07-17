import { deleteCookie, getCookie } from "cookies-next";

// The access and refresh tokens are httpOnly cookies owned by the backend;
// JavaScript cannot read or delete them. Real clearing happens server-side
// via POST /auth/logout. Only the JS-visible helper cookies are cleared here.
export function clearAuthCookies() {
  deleteCookie("auth_session_flag");
  deleteCookie("auth_csrf_token");
}

export function getAuthSessionFlag() {
  return getCookie("auth_session_flag");
}

export function getCsrfTokenCookie(): string | null {
  return (getCookie("auth_csrf_token") as string) ?? null;
}
