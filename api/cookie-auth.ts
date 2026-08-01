import { deleteCookie } from "cookies-next";

export function clearAuthCookies() {
  deleteCookie("refresh_token");
}
