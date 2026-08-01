import axios, { AxiosResponse } from "axios";
import apiClient from "./client";
import { ApiResponse } from "../types";
import { LoginCredentials, LoginResponse } from "@/types/auth";
import { useAuthStore } from "@/stores/auth-store";

export const authService = {
  login: async (
    credentials: LoginCredentials,
  ): Promise<AxiosResponse<ApiResponse<LoginResponse>>> => {
    const response = await axios.post("/api/auth/login", credentials, {
      withCredentials: true,
    });

    const payload = response.data?.data ?? response.data;
    const accessToken = payload?.accessToken ?? payload?.access_token ?? null;

    if (accessToken) {
      useAuthStore.getState().setAccessToken(accessToken);
    }

    return response as AxiosResponse<ApiResponse<LoginResponse>>;
  },

  logout: async (): Promise<AxiosResponse<ApiResponse<null>>> => {
    return axios.post("/api/auth/logout", {}, { withCredentials: true });
  },

  resetPassword: async (
    password: string,
    token: string,
    email: string,
  ): Promise<AxiosResponse<ApiResponse<null>>> => {
    const payload = {
      email,
      token,
      password,
    };

    return apiClient.post("/auth/set-password", payload);
  },

  forgetPassword: async (
    email: string,
  ): Promise<AxiosResponse<ApiResponse<null>>> => {
    const payload = {
      email,
    };

    return apiClient.post("/auth/forgot-password", payload);
  },
};
