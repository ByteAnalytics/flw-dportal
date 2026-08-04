import { QueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";

let queryClient: QueryClient;

function shouldRetry(failureCount: number, error: unknown) {
  if (isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) {
    return false;
  }
  return failureCount < 2;
}

export function getQueryClient() {
  if (!queryClient) {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 5 * 60 * 1000,
          gcTime: 10 * 60 * 1000,
          retry: shouldRetry,
          refetchOnWindowFocus: false,
          refetchOnReconnect: true,
          refetchOnMount: false,
        },
        mutations: {
          retry: false,
        },
      },
    });
  }
  return queryClient;
}
