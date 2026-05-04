/* eslint-disable @typescript-eslint/no-explicit-any */

import axios from "axios";
import { setRefreshTokenCookie } from "@/api/cookie-auth";
import { useAuthStore } from "@/stores/auth-store";
import { EnvironmentHelper } from "@/lib/environment-utils";

const API_BASE = EnvironmentHelper.getApiBaseUrl();

const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 60000,
  withCredentials: true,
});

let isRefreshing = false;
let refreshQueue: {
  resolve: (token?: string) => void;
  reject: (error?: any) => void;
}[] = [];

function processQueue(error: any, token: string | null = null) {
  refreshQueue.forEach((pendingRequest) =>
    error
      ? pendingRequest.reject(error)
      : pendingRequest.resolve(token || undefined),
  );
  refreshQueue = [];
}

apiClient.interceptors.request.use(
  (config) => {
    const { accessToken } = useAuthStore.getState();
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const requestFailed = status === 401 || status === 403;

    if (requestFailed && originalRequest?.url?.includes("/auth/refresh")) {
      const { logout } = useAuthStore.getState();
      logout();
      window.location.replace("/auth/sign-in");
      return Promise.reject(error);
    }

    if (requestFailed && !originalRequest._retry) {
      originalRequest._retry = true;

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          refreshQueue.push({ resolve, reject });
        })
          .then(() => apiClient(originalRequest))
          .catch((refreshError) => Promise.reject(refreshError));
      }

      isRefreshing = true;

      try {
        const { refreshToken, hydrate } = useAuthStore.getState();
        if (!refreshToken) {
          throw new Error("No refresh token available");
        }

        const refreshResponse = await axios.post(
          `${API_BASE}/auth/refresh`,
          { refresh_token: refreshToken },
          {
            withCredentials: true,
          },
        );

        const nestedRefreshData = refreshResponse.data?.data;
        const newAccessToken =
          refreshResponse.data?.access_token ??
          nestedRefreshData?.access_token ??
          (typeof nestedRefreshData === "string" ? nestedRefreshData : null);

        if (!newAccessToken) {
          throw new Error("Failed to refresh token - no access token received");
        }

        const newRefreshToken =
          refreshResponse.data?.refresh_token ??
          nestedRefreshData?.refresh_token ??
          refreshToken;

        if (newRefreshToken) {
          setRefreshTokenCookie(newRefreshToken);
        }

        const meResponse = await axios.get(`${API_BASE}/users/me`, {
          headers: { Authorization: `Bearer ${newAccessToken}` },
          withCredentials: true,
        });

        const user = meResponse.data?.data || meResponse.data;
        hydrate(user, newAccessToken, newRefreshToken);

        processQueue(null, newAccessToken);
        return apiClient(originalRequest);
      } catch (refreshError) {
        const { logout } = useAuthStore.getState();
        processQueue(refreshError, null);
        logout();
        window.location.replace("/auth/sign-in");
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default apiClient;
