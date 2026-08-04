import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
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

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let isRefreshing = false;
let refreshQueue: {
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}[] = [];

function processQueue(error: unknown, token: string | null) {
  refreshQueue.forEach(({ resolve, reject }) => {
    if (error || !token) {
      reject(error);
    } else {
      resolve(token);
    }
  });
  refreshQueue = [];
}

function redirectToSignIn() {
  if (typeof window === "undefined") return;
  if (window.location.pathname.startsWith("/auth/sign-in")) return;
  window.location.replace("/auth/sign-in");
}

function forceLogout(error: unknown) {
  const { logout, clearAccessToken } = useAuthStore.getState();
  clearAccessToken();
  logout();
  redirectToSignIn();
  return Promise.reject(error);
}

apiClient.interceptors.request.use(
  (config) => {
    const accessToken = useAuthStore.getState().accessToken;
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    } else {
      delete config.headers.Authorization;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;

    if (status !== 401 || !originalRequest || originalRequest._retry) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    if (isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        refreshQueue.push({ resolve, reject });
      }).then((token) => {
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return apiClient(originalRequest);
      });
    }

    isRefreshing = true;

    try {
      const { hydrate, setAccessToken } = useAuthStore.getState();

      const refreshResponse = await axios.post(
        "/api/auth/refresh",
        {},
        { withCredentials: true, timeout: 10_000 },
      );

      const refreshData = refreshResponse.data?.data ?? refreshResponse.data;
      const nextAccessToken =
        refreshData?.accessToken ?? refreshData?.access_token ?? null;
      const user = refreshData?.user ?? null;

      if (!nextAccessToken) {
        throw new Error("No access token returned from refresh");
      }

      setAccessToken(nextAccessToken);
      if (user) {
        hydrate(user);
      }

      processQueue(null, nextAccessToken);

      originalRequest.headers.Authorization = `Bearer ${nextAccessToken}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError, null);
      return forceLogout(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

export default apiClient;
