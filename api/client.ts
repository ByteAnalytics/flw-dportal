/* eslint-disable @typescript-eslint/no-explicit-any */

import axios from "axios";
import { getCsrfTokenCookie } from "@/api/cookie-auth";
import { useAuthStore } from "@/stores/auth-store";
import { EnvironmentHelper } from "@/lib/environment-utils";

const localHosts = new Set(["localhost", "127.0.0.1", "0.0.0.0"]);

const resolveApiBaseUrl = () => {
  const apiBaseUrl = EnvironmentHelper.getApiBaseUrl();

  if (typeof window === "undefined") {
    return apiBaseUrl;
  }

  try {
    const apiUrl = new URL(apiBaseUrl);
    const browserHost = window.location.hostname;

    if (
      localHosts.has(apiUrl.hostname) &&
      localHosts.has(browserHost) &&
      apiUrl.hostname !== browserHost
    ) {
      apiUrl.hostname = browserHost;
      return apiUrl.toString().replace(/\/$/, "");
    }
  } catch {
    return apiBaseUrl;
  }

  return apiBaseUrl;
};

const API_BASE = resolveApiBaseUrl();

const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 60000,
  withCredentials: true,
});

let isRefreshing = false;
let refreshQueue: {
  resolve: () => void;
  reject: (error?: any) => void;
}[] = [];

function processQueue(error: any) {
  refreshQueue.forEach((pendingRequest) =>
    error ? pendingRequest.reject(error) : pendingRequest.resolve(),
  );
  refreshQueue = [];
}

apiClient.interceptors.request.use(
  (config) => {
    const method = config.method?.toUpperCase();
    if (method && !["GET", "HEAD", "OPTIONS"].includes(method)) {
      const csrfToken = getCsrfTokenCookie();
      if (csrfToken) {
        config.headers["X-CSRF-Token"] = csrfToken;
      }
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
        return new Promise<void>((resolve, reject) => {
          refreshQueue.push({ resolve, reject });
        })
          .then(() => apiClient(originalRequest))
          .catch((refreshError) => Promise.reject(refreshError));
      }

      isRefreshing = true;

      try {
        const { hydrate } = useAuthStore.getState();
        const csrfToken = getCsrfTokenCookie();

        const refreshResponse = await axios.post(
          `${API_BASE}/auth/refresh`,
          {},
          {
            withCredentials: true,
            headers: csrfToken ? { "X-CSRF-Token": csrfToken } : {},
          },
        );

        const refreshData = refreshResponse.data?.data;
        const user = refreshData?.user ?? null;

        if (user) {
          hydrate(user, null, null);
        }

        processQueue(null);
        return apiClient(originalRequest);
      } catch (refreshError) {
        const { logout } = useAuthStore.getState();
        processQueue(refreshError);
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
