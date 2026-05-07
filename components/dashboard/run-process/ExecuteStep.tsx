"use client";

import React from "react";
import { ArrowLeft, Download } from "lucide-react";
import CustomButton from "@/components/ui/custom-button";
import { ExecPhase, Process } from "@/types/processes";
import { formatCurrency, formatLabel } from "@/lib/utils";

interface ExecuteStepProps {
  process: Process;
  execPhase: ExecPhase;
  result: unknown;
  error?: string | null;
  lastExportFilename?: string | null;
  isExporting?: boolean;
  onExport?: () => void;
  onRunAnother: () => void;
  onDashboard: () => void;
}

interface StatItem {
  label: string;
  value: string;
  green?: boolean;
}

// Reusable Loading/Executing Component
const ExecutingState: React.FC<{ processTitle: string }> = ({
  processTitle,
}) => (
  <div className="flex flex-col items-center justify-center py-12 text-center gap-5">
    <div className="w-14 h-14 border-[3px] border-[#F0F2EF] border-t-[#F5A623] rounded-full animate-spin" />
    <div>
      <h3 className="text-[16px] font-bold mb-1.5">Executing Process...</h3>
      <p className="text-[13px] text-[#9A9E9D]">{processTitle}</p>
    </div>
    <div className="w-full h-1.5 bg-[#F0F2EF] rounded-full overflow-hidden">
      <div className="h-full bg-[#F5A623] rounded-full w-[60%] transition-all duration-1000" />
    </div>
    <p className="text-[12px] text-[#F5A623] font-medium">
      ✓ Processing records...
    </p>
  </div>
);

// Reusable Success Header Component
const SuccessHeader: React.FC<{ processTitle: string }> = ({
  processTitle,
}) => (
  <div className="text-center py-2">
    <div className="w-12 h-12 bg-[#D6F5E3] rounded-full flex items-center justify-center mx-auto mb-4">
      <svg
        className="w-6 h-6 text-[#006D37]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      >
        <polyline points="20 6 9 17 4 12" />
      </svg>
    </div>
    <h3 className="text-[16px] font-bold mb-1">
      Process Completed Successfully
    </h3>
    <p className="text-[13px] text-[#9A9E9D]">{processTitle}</p>
  </div>
);

const FailedHeader: React.FC<{ processTitle: string; error: string }> = ({
  processTitle,
  error,
}) => (
  <div className="text-center py-2">
    <div className="w-12 h-12 bg-[#FEE2E2] rounded-full flex items-center justify-center mx-auto mb-4">
      <span className="text-[#DC2626] text-[22px] font-bold">!</span>
    </div>
    <h3 className="text-[16px] font-bold mb-1">Process Execution Failed</h3>
    <p className="text-[13px] text-[#9A9E9D]">{processTitle}</p>
    <p className="text-[12px] text-[#B91C1C] mt-3">{error}</p>
  </div>
);

// Reusable Stat Card Component
const StatCard: React.FC<StatItem> = ({ label, value, green }) => (
  <div className="bg-[#F9F9F9] border border-[#E1E3E2] flex flex-col items-center rounded-[10px] p-3 text-center">
    <p className="text-[11px] text-[#9A9E9D] mb-1.5">{label}</p>
    <p
      className={`text-[18px] font-bold ${green ? "text-[#006D37]" : "text-[#0A0A0A]"}`}
    >
      {value}
    </p>
  </div>
);

// Reusable Footer Actions Component
interface FooterActionsProps {
  onRunAnother: () => void;
  onDashboard: () => void;
  onExport?: () => void;
  isExporting?: boolean;
  lastExportFilename?: string | null;
  runAnotherText?: string;
  dashboardText?: string;
}

const FooterActions: React.FC<FooterActionsProps> = ({
  onRunAnother,
  onDashboard,
  onExport,
  isExporting = false,
  lastExportFilename,
  runAnotherText = "↻ Run Another",
  dashboardText = "Dashboard",
}) => (
  <div className="flex flex-col gap-2 pt-3 border-t border-[#E1E3E2]">
    {onExport && (
      <div className="flex flex-col gap-1.5">
        <CustomButton
          title={isExporting ? "Exporting..." : "Export Excel"}
          onClick={onExport}
          isLoading={isExporting}
          disabled={isExporting}
          showIcon
          icon={<Download className="w-3.5 h-3.5" />}
          iconPosition="left"
          textClassName="!text-[0.875rem] font-[600]"
          className="w-full rounded-[8px] !h-[40px] !bg-white border border-[#E1E3E2] !text-[#5B5F5E] hover:!bg-[#F3F3F3] hover:!text-[#0A0A0A]"
        />
        {lastExportFilename && (
          <p className="text-[11px] text-[#6B7280] mt-2">
            Last export: {lastExportFilename}
          </p>
        )}
      </div>
    )}

    <div className="flex flex-col gap-2.5 sm:flex-row">
      <CustomButton
        title={runAnotherText}
        onClick={onRunAnother}
        textClassName="!text-[0.875rem] font-[600]"
        className="flex-1 rounded-[8px] !h-[40px] !bg-[#F5A623] hover:!bg-[#D4911A] hover:!text-white"
      />
      <button
        onClick={onDashboard}
        className="flex-1 bg-white border border-[#E1E3E2] text-[#5B5F5E] font-medium text-[13px] rounded-[8px] h-[40px] flex items-center justify-center gap-1.5 hover:bg-[#F3F3F3]"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> {dashboardText}
      </button>
    </div>
  </div>
);

const buildStats = (result: unknown): StatItem[] => {
  if (!result || typeof result !== "object") {
    return [{ label: "Status", value: "Completed", green: true }];
  }

  const data = result as Record<string, unknown>;
  const stats: StatItem[] = [];

  if (typeof data.status === "string") {
    stats.push({
      label: "Status",
      value: formatLabel(data.status),
      green: data.status !== "error" && data.status !== "flagged",
    });
  }

  if (typeof data.bank_name === "string") {
    stats.push({ label: "Bank", value: data.bank_name });
  }

  if (typeof data.net_change === "number") {
    stats.push({
      label: "Net Change",
      value: formatCurrency(data.net_change),
      green: data.net_change >= 0,
    });
  }

  if (Array.isArray(data.exceptions)) {
    stats.push({
      label: "Exceptions",
      value: data.exceptions.length.toString(),
      green: data.exceptions.length === 0,
    });
  }

  if (typeof data.output === "string") {
    stats.push({
      label: "Output",
      value: data.output.trim() ? "Available" : "Empty",
      green: Boolean(data.output.trim()),
    });
  }

  return stats.length
    ? stats
    : [{ label: "Status", value: "Completed", green: true }];
};

export const ExecuteStep: React.FC<ExecuteStepProps> = ({
  process,
  execPhase,
  result,
  error,
  lastExportFilename,
  isExporting,
  onExport,
  onRunAnother,
  onDashboard,
}) => {
  if (execPhase === "running") {
    return <ExecutingState processTitle={process.process_name} />;
  }

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <FailedHeader processTitle={process.process_name} error={error} />
        <FooterActions onRunAnother={onRunAnother} onDashboard={onDashboard} />
      </div>
    );
  }

  const stats = buildStats(result);

  return (
    <div className="flex flex-col gap-4">
      <SuccessHeader processTitle={process.process_name} />

      <div className="grid grid-cols-2 gap-2.5">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </div>

      <div className="bg-white border border-[#E1E3E2] rounded-[10px] p-3.5">
        <p className="text-[12px] font-semibold text-[#111827] mb-2">
          Result payload
        </p>
        <pre className="text-[11px] text-[#4B5563] whitespace-pre-wrap break-words">
          {JSON.stringify(result ?? { status: "completed" }, null, 2)}
        </pre>
      </div>

      <FooterActions
        onRunAnother={onRunAnother}
        onDashboard={onDashboard}
        onExport={onExport}
        isExporting={isExporting}
        lastExportFilename={lastExportFilename}
      />
    </div>
  );
};
