import axios from "axios";

export interface ValidationErrorItem {
  message: string;
  severity?: string;
  column?: string | null;
  sheet?: string | null;
  excel_rows?: number[] | null;
  error_count?: number | null;
}

export interface ValidationErrorSummary {
  total_files?: number;
  valid_files?: number;
  invalid_files?: number;
  total_errors?: number;
  validation_passed?: boolean;
}

export interface ValidationErrorPayload {
  message: string;
  errors: ValidationErrorItem[];
  summary?: ValidationErrorSummary;
}

export const extractValidationPayload = (
  err: unknown,
): ValidationErrorPayload | null => {
  if (!axios.isAxiosError(err)) return null;

  const data = err.response?.data;

  const rawDetail = data?.detail ?? data?.data?.detail ?? null;

  if (!rawDetail || typeof rawDetail !== "string") return null;

  if (!rawDetail.includes("Validation failed")) return null;

  // The detail string comes from the API and must never be executed as
  // code (FLW-SEC-DPORTAL-FRONTEND F1). Parse it as data only: try strict
  // JSON first, then retry once after normalizing Python literals.
  const candidates = [
    rawDetail,
    rawDetail
      .replace(/\bNone\b/g, "null")
      .replace(/\bTrue\b/g, "true")
      .replace(/\bFalse\b/g, "false")
      .replace(/'/g, '"'),
  ];

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === "object") {
        return parsed as ValidationErrorPayload;
      }
    } catch {
      // fall through to the next candidate
    }
  }

  console.error("Validation payload parse failed");
  return null;
};
