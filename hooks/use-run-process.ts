"use client";

import { useMutation } from "@tanstack/react-query";
import apiClient from "@/api/client";
import { Process } from "@/types/processes";

export interface RunProcessPayload {
  process: Process;
  files: File[];
}

export interface RunProcessResponse {
  data: unknown;
}

export interface ExportProcessResponse {
  blob: Blob;
  filename: string;
}

const DEFAULT_EXPORT_FILENAME = "process-export.xlsx";

const requireEndpoint = (
  endpoint: string | null | undefined,
  message: string,
): string => {
  if (!endpoint) {
    throw new Error(message);
  }

  return endpoint;
};

const buildFormData = (fieldName: string, files: File[]) => {
  const formData = new FormData();
  files.forEach((file) => formData.append(fieldName, file));
  return formData;
};

const extractFilename = (
  contentDispositionHeader: string | null | undefined,
): string => {
  const match = contentDispositionHeader?.match(/filename="?([^"]+)"?/i);
  return match?.[1] ?? DEFAULT_EXPORT_FILENAME;
};

async function runProcessRequest({
  process,
  files,
}: RunProcessPayload): Promise<RunProcessResponse> {
  const endpoint = requireEndpoint(
    process.run_endpoint,
    "This process does not expose a run endpoint.",
  );

  if (process.supports_file_upload) {
    if (!files.length) {
      throw new Error("Upload at least one file before running this process.");
    }

    const formData = buildFormData("file", [files[0]]);
    const response = await apiClient.post(endpoint, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });

    return { data: response.data };
  }

  const response = await apiClient.post(endpoint, {});
  return { data: response.data };
}

async function exportProcessRequest({
  process,
  files,
}: RunProcessPayload): Promise<ExportProcessResponse> {
  const endpoint = requireEndpoint(
    process.export_endpoint,
    "This process does not support Excel export.",
  );

  if (!files.length) {
    throw new Error("Upload at least one file before exporting.");
  }

  const formData = buildFormData("files", files);
  const response = await apiClient.post<Blob>(endpoint, formData, {
    headers: { "Content-Type": "multipart/form-data" },
    responseType: "blob",
  });

  return {
    blob: response.data,
    filename: extractFilename(response.headers["content-disposition"]),
  };
}

export const downloadBlobFile = (blob: Blob, filename: string) => {
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
};

export const useRunProcess = () =>
  useMutation({
    mutationFn: runProcessRequest,
  });

export const useRunProcessWithExport = () =>
  useMutation({
    mutationFn: exportProcessRequest,
  });
