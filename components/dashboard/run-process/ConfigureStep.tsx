"use client";

import React from "react";
import { ArrowLeft, Info } from "lucide-react";
import CustomButton from "@/components/ui/custom-button";
import { DataSourceType, Process } from "@/types/processes";

interface ConfigureStepProps {
  process: Process;
  dataSource: DataSourceType;
  selectedFiles: File[];
  isExecuting: boolean;
  onBack: () => void;
  onExecute: () => void;
}

const DS_LABEL: Record<NonNullable<DataSourceType>, string> = {
  both: "Upload + API",
  api: "API Connection",
  upload: "File Upload",
};

interface SummaryItemProps {
  label: string;
  value: string;
}

const SummaryItem: React.FC<SummaryItemProps> = ({ label, value }) => (
  <div>
    <p className="text-[11px] text-[#9A9E9D] mb-1">{label}</p>
    <p className="text-[12px] font-semibold text-[#0A0A0A] leading-snug">
      {value}
    </p>
  </div>
);

// Reusable Footer Action Component
interface FooterActionsProps {
  onBack: () => void;
  onExecute: () => void;
  showInfoNote?: boolean;
  backButtonText?: string;
  executeButtonText?: string;
  isSubmitting?: boolean;
  disableExecute?: boolean;
}

const FooterActions: React.FC<FooterActionsProps> = ({
  onBack,
  onExecute,
  showInfoNote = true,
  backButtonText = "Back",
  executeButtonText = "Execute",
  isSubmitting = false,
  disableExecute = false,
}) => (
  <div className="flex items-center justify-between pt-3 border-t border-[#E1E3E2] mt-auto">
    <button
      onClick={onBack}
      disabled={isSubmitting}
      className="flex items-center gap-1.5 bg-white border border-[#E1E3E2] rounded-[10px] px-4 py-2.5 text-[13px] font-medium text-[#5B5F5E] hover:bg-[#F3F3F3] disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <ArrowLeft className="w-3.5 h-3.5" /> {backButtonText}
    </button>

    {showInfoNote && (
      <div className="flex items-center gap-1.5 text-[11px] text-[#9A9E9D]">
        <Info className="w-3.5 h-3.5" /> Human review required at completion
      </div>
    )}

    <CustomButton
      title={isSubmitting ? "Executing..." : executeButtonText}
      onClick={onExecute}
      disabled={isSubmitting || disableExecute}
      textClassName="!text-[0.875rem] font-[600]"
      className="rounded-[8px] !h-[38px] min-w-[110px] bg-[#006D37] hover:bg-[#D4911A] disabled:opacity-50"
    />
  </div>
);

export const ConfigureStep: React.FC<ConfigureStepProps> = ({
  process,
  dataSource,
  selectedFiles,
  isExecuting,
  onBack,
  onExecute,
}) => {
  const dsLabel = dataSource ? DS_LABEL[dataSource] : "—";
  const SUMMARY_ITEMS = [
    { label: "Process", value: process.process_name },
    { label: "Data Source", value: dsLabel },
    {
      label: "Integrations",
      value: process.apis?.length
        ? process.apis.map((api) => api.name).join(", ")
        : "None",
    },
    {
      label: "Files Ready",
      value: process.supports_file_upload
        ? `${selectedFiles.length} file(s)`
        : "Not required",
    },
  ];

  const canExecute =
    !process.supports_file_upload || selectedFiles.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-[#F9F9F9] rounded-[10px] p-3.5 text-[12px] text-[#7A7E7D] leading-relaxed">
        {process.description}
      </div>

      <div className="bg-[#F3F3F3] rounded-[10px] p-3.5">
        <p className="text-[10px] font-bold text-[#9A9E9D] uppercase tracking-wider mb-3">
          Execution Summary
        </p>
        <div className="grid grid-cols-2 gap-2">
          {SUMMARY_ITEMS.map((item) => (
            <SummaryItem
              key={item.label}
              label={item.label}
              value={item.value}
            />
          ))}
        </div>
      </div>

      {process.supports_file_upload && selectedFiles.length > 0 && (
        <div className="text-[10px] text-[#9A9E9D] px-1">
          <p className="font-semibold text-[#6B7280] mb-1">Files queued</p>
          <div className="space-y-1">
            {selectedFiles.map((file) => (
              <p key={`${file.name}-${file.size}`}>• {file.name}</p>
            ))}
          </div>
        </div>
      )}

      {process.supports_file_upload && !selectedFiles.length && (
        <div className="rounded-[10px] bg-[#FFF7ED] px-3.5 py-3 text-[12px] text-[#B45309]">
          Upload a file before executing this process.
        </div>
      )}

      <FooterActions
        onBack={onBack}
        onExecute={onExecute}
        isSubmitting={isExecuting}
        disableExecute={!canExecute}
      />
    </div>
  );
};
