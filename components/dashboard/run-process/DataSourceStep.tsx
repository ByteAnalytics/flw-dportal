"use client";

import React, { useRef, useState } from "react";
import {
  File as FileIcon,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import CustomButton from "@/components/ui/custom-button";
import { SOURCE_OPTIONS } from "@/constants/data";
import { DataSourceType, Process } from "@/types/processes";

interface DataSourceStepProps {
  process: Process;
  dataSource: DataSourceType;
  setDataSource: (v: DataSourceType) => void;
  selectedFiles: File[];
  setSelectedFiles: (files: File[]) => void;
  onContinue: () => void;
}

const formatBytes = (bytes: number): string => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const getFileIcon = (file: File) => {
  if (file.type.startsWith("image/")) {
    return <ImageIcon className="w-4 h-4 text-blue-500" />;
  }

  if (file.type === "application/pdf") {
    return <FileText className="w-4 h-4 text-red-500" />;
  }

  if (
    file.type.includes("sheet") ||
    file.type.includes("excel") ||
    file.name.endsWith(".csv")
  ) {
    return <FileSpreadsheet className="w-4 h-4 text-green-600" />;
  }

  return <FileIcon className="w-4 h-4 text-gray-400" />;
};

// Reusable Source Option Card Component
interface SourceOptionCardProps {
  option: {
    key: DataSourceType;
    icon: string;
    title: string;
    sub: string;
  };
  isSelected: boolean;
  onSelect: () => void;
}

const SourceOptionCard: React.FC<SourceOptionCardProps> = ({
  option,
  isSelected,
  onSelect,
}) => (
  <button
    onClick={onSelect}
    className={cn(
      "border rounded-[12px] p-4 text-center transition-all",
      isSelected
        ? "border-[#EAA945] bg-[#EAA945]/10"
        : "border-[#E1E3E2] bg-white hover:border-[#EAA945]",
    )}
  >
    <div className="text-xl mb-2">{option.icon}</div>
    <div className="text-[13px] font-semibold text-[#0A0A0A] mb-1">
      {option.title}
    </div>
    <div className="text-[11px] text-[#9A9E9D]">{option.sub}</div>
  </button>
);

// Reusable File Upload Component
interface FileUploadProps {
  acceptedFormats?: string;
  selectedFiles: File[];
  onFilesChange: (files: File[]) => void;
  allowMultiple: boolean;
}

const FileUpload: React.FC<FileUploadProps> = ({
  acceptedFormats = "JPEG, PDF, PNG, CSV, Excel",
  selectedFiles,
  onFilesChange,
  allowMultiple,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFilesSelected = (incoming: FileList | null) => {
    if (!incoming) return;

    const nextFiles = Array.from(incoming);
    onFilesChange(allowMultiple ? nextFiles : nextFiles.slice(0, 1));
    setIsDragging(false);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const removeFile = (index: number) => {
    onFilesChange(selectedFiles.filter((_, currentIndex) => currentIndex !== index));
  };

  return (
    <div>
      <p className="text-[14px] font-semibold mb-2.5">Upload Files</p>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          handleFilesSelected(event.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "border-2 border-dashed rounded-[12px] p-7 text-center bg-[#FAFAFA] cursor-pointer transition-colors",
          isDragging
            ? "border-[#EAA945] bg-[#EAA945]/5"
            : "border-[#D1D5DB] hover:border-[#EAA945]/60",
        )}
      >
        <svg
          className={cn(
            "w-9 h-9 mx-auto mb-2.5 transition-colors",
            isDragging ? "text-[#EAA945]" : "text-[#C0C4C3]",
          )}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <polyline points="16 16 12 12 8 16" />
          <line x1="12" y1="12" x2="12" y2="21" />
          <path d="M20.39 18.39A5 5 0 0018 9h-1.26A8 8 0 103 16.3" />
        </svg>
        <p className="text-[13px] text-[#9A9E9D] mb-3">
          Upload {allowMultiple ? "one or more files" : "a file"} to execute
          this process.
        </p>
        <div className="flex items-center justify-center gap-3">
          <span className="bg-white border border-[#E1E3E2] rounded-[8px] px-3.5 py-1.5 text-[12px] font-medium text-[#5B5F5E]">
            Choose Files
          </span>
          <span className="text-[12px] text-[#9A9E9D]">
            {selectedFiles.length
              ? `${selectedFiles.length} file${selectedFiles.length > 1 ? "s" : ""} selected`
              : "No file chosen"}
          </span>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple={allowMultiple}
          className="hidden"
          onChange={(event) => handleFilesSelected(event.target.files)}
        />
        <p className="text-[11px] text-[#9A9E9D] mt-3">
          Accepted: {acceptedFormats}
        </p>
      </div>

      {selectedFiles.length > 0 && (
        <div className="mt-3 flex flex-col gap-2">
          {selectedFiles.map((file, index) => (
            <div
              key={`${file.name}-${file.size}`}
              className="flex items-center gap-3 bg-white border border-[#E1E3E2] rounded-[10px] px-3 py-2.5"
            >
              <div className="flex-shrink-0">{getFileIcon(file)}</div>
              <div className="flex-1 min-w-0 text-left">
                <p className="text-[12px] font-medium text-[#0A0A0A] truncate">
                  {file.name}
                </p>
                <p className="text-[11px] text-[#9A9E9D]">
                  {formatBytes(file.size)}
                </p>
              </div>
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  removeFile(index);
                }}
                className="flex-shrink-0 w-[22px] h-[22px] flex items-center justify-center rounded-full text-[#9A9E9D] hover:text-red-500 hover:bg-red-50 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          {allowMultiple && selectedFiles.length > 1 && (
            <p className="text-[10px] text-[#9CA3AF] px-1">
              Execution uses the first file. Excel export will include all
              selected files.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

const ApiSourceInfo: React.FC = () => (
  <div className="bg-[#F9F9F9] border border-[#E1E3E2] rounded-[10px] p-3.5">
    <p className="text-[14px] font-semibold text-[#0A0A0A] mb-1">
      API source
    </p>
    <p className="text-[12px] text-[#6B7280] leading-relaxed">
      This process pulls data from its configured integration path. Specific
      connection details are not shown here.
    </p>
  </div>
);

// Reusable Info Card Component
interface InfoCardProps {
  process: Process;
}

const InfoCard: React.FC<InfoCardProps> = ({ process }) => (
  <div className="bg-[#EFF4FF] rounded-[10px] p-3.5 text-[13px] text-[#2E5DB0] border border-[#2E5DB0]/20 leading-relaxed">
    {process.description} Input: {process.inputs ?? "Workflow-specific"}.
  </div>
);

export const DataSourceStep: React.FC<DataSourceStepProps> = ({
  process,
  dataSource,
  setDataSource,
  selectedFiles,
  setSelectedFiles,
  onContinue,
}) => {
  const sourceOptions = SOURCE_OPTIONS.filter((option) => {
    if (option.key === "upload") {
      return Boolean(process.supports_file_upload);
    }

    if (option.key === "api") {
      return !process.supports_file_upload && Boolean(process.apis?.length);
    }

    return false;
  });

  const showFileUpload = dataSource === "upload" || dataSource === "both";
  const showApiInfo = dataSource === "api" || dataSource === "both";
  const canContinue =
    Boolean(dataSource) && (!showFileUpload || selectedFiles.length > 0);

  return (
    <div className="flex flex-col gap-5">
      <InfoCard process={process} />

      <div>
        <p className="text-[14px] font-semibold text-[#0A0A0A] mb-3">
          How would you like to provide data?
        </p>
        <div className="grid grid-cols-1 gap-2.5">
          {sourceOptions.map((opt) => (
            <SourceOptionCard
              key={opt.key}
              option={opt}
              isSelected={dataSource === opt.key}
              onSelect={() => setDataSource(opt.key)}
            />
          ))}
        </div>
      </div>

      {showFileUpload && (
        <FileUpload
          acceptedFormats={process.inputs}
          selectedFiles={selectedFiles}
          onFilesChange={setSelectedFiles}
          allowMultiple={Boolean(process.supports_export)}
        />
      )}
      {showApiInfo && <ApiSourceInfo />}

      {dataSource && (
        <CustomButton
          title="Continue"
          onClick={onContinue}
          disabled={!canContinue}
          textClassName="!text-[0.875rem] font-[600]"
          className="w-full rounded-[12px] !h-[43px] !bg-[#F5A623] hover:!bg-[#D4911A] hover:!text-white disabled:opacity-50 disabled:cursor-not-allowed"
        />
      )}
    </div>
  );
};
