import type { Process } from "@/types/processes";

const PROCESS_DISPLAY_NAMES: Record<string, string> = {
  mcc_classification: "MCC Classification",
  reconcile: "Zero Transaction Reconciliation",
  daily_revenue_spool: "Daily Revenue Spool",
  fx_reporting_monthly: "Monthly FX Reporting",
  fx_revenue_daily: "Daily FX Revenue",
  send_rfm_prod: "Send RFM Production File",
  load_to_sftp: "Load to SFTP",
};

const ACRONYMS: Record<string, string> = {
  fx: "FX",
  mcc: "MCC",
  rfm: "RFM",
  sftp: "SFTP",
};

const titleize = (value: string) =>
  value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase();
      return ACRONYMS[lower] ?? `${lower.charAt(0).toUpperCase()}${lower.slice(1)}`;
    })
    .join(" ");

export const getProcessDisplayName = (
  process: Pick<Process, "id" | "process_name"> | string | null | undefined,
) => {
  if (!process) return "";

  if (typeof process === "string") {
    return PROCESS_DISPLAY_NAMES[process] ?? titleize(process);
  }

  return (
    PROCESS_DISPLAY_NAMES[process.id] ??
    PROCESS_DISPLAY_NAMES[process.process_name] ??
    titleize(process.process_name || process.id)
  );
};
