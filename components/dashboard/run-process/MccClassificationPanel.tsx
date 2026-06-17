"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Link2,
  RotateCcw,
  Save as SaveIcon,
  Sparkles,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import apiClient from "@/api/client";
import CustomButton from "@/components/ui/custom-button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Process } from "@/types/processes";
import { extractErrorMessage } from "@/lib/utils";

interface MCCResult {
  code: string;
  name: string;
  confidence: number;
  justification: string;
  restricted: boolean;
  restriction_reason?: string | null;
}

interface CustomerProfile {
  mid: string;
  customer_name?: string | null;
  business_description?: string | null;
  sign_up_date?: string | null;
  country_description?: string | null;
  found: boolean;
}

interface EvidenceSummary {
  customer_summary?: string | null;
  input_description?: string | null;
  website_summary?: string | null;
  sources?: EvidenceSource[];
  fetched_urls: string[];
  failed_urls: string[];
}

interface EvidenceSource {
  index: number;
  url: string;
  title?: string | null;
  summary: string;
  extracted_fields?: string[];
}

interface BusinessProfile {
  business_description?: string | null;
  products_and_services?: string[];
  current_customers?: string[];
  limitations?: string[];
}

interface SourceAssessment {
  source_index: number;
  url?: string | null;
  title?: string | null;
  summary: string;
  relevance?: string | null;
}

interface ResearchCheck {
  name: string;
  status: "passed" | "partial" | "failed";
  summary: string;
}

interface MCCCandidate {
  code: string;
  name: string;
  description: string;
  restricted: boolean;
  restriction_reason?: string | null;
}

interface MCCClassificationOutput {
  mid: string;
  business_name?: string | null;
  customer?: CustomerProfile | null;
  evidence?: EvidenceSummary | null;
  business_profile?: BusinessProfile | null;
  source_assessments?: SourceAssessment[];
  research_checks?: ResearchCheck[];
  input_meta?: Record<string, unknown> | null;
  candidate_mccs: MCCCandidate[];
  primary_mcc: MCCResult | null;
  secondary_mccs: MCCResult[] | null;
  catalog_version: string;
  agent_version: string;
  classified_at: string;
  status: "success" | "partial" | "failed";
  errors: string[];
  saved: boolean;
  saved_id?: string | null;
  saved_at?: string | null;
}

interface ClassificationSaveResponse {
  id: string;
  saved: boolean;
  saved_at: string;
  updated: boolean;
  update_date?: string | null;
}

interface MCCClassificationHistoryItem {
  id: string;
  mid: string;
  merchant_name: string;
  primary_mcc_code: string;
  primary_mcc_name: string;
  primary_mcc_confidence: number;
  restricted_flag: boolean;
  saved_at: string;
  update_date?: string | null;
  classified_at: string;
}

interface MCCFormState {
  mid: string;
  business_url: string;
  business_description: string;
  additional_urls: string;
}

interface RationaleEvidenceLink {
  targetId: string;
  label: string;
  source: string;
  detail: string;
}

interface MccClassificationPanelProps {
  process: Process;
  onDashboard: () => void;
}

const initialForm: MCCFormState = {
  mid: "",
  business_url: "",
  business_description: "",
  additional_urls: "",
};

const inputClassName =
  "h-[40px] w-full rounded-[10px] border border-[#E1E3E2] bg-white px-3 text-[13px] font-medium text-[#111827] outline-none transition focus:border-[#006D37] focus:ring-1 focus:ring-[#006D37]";

const textareaClassName =
  "min-h-[92px] w-full rounded-[10px] border border-[#E1E3E2] bg-white px-3 py-2.5 text-[13px] font-medium text-[#111827] outline-none transition focus:border-[#006D37] focus:ring-1 focus:ring-[#006D37]";

const fieldLabels: Record<keyof MCCFormState, string> = {
  mid: "MID",
  business_url: "Business URL",
  business_description: "Business description",
  additional_urls: "Additional URLs",
};

const MCC_CLASSIFICATION_TIMEOUT_MS = 300_000;

const confidencePct = (value: number) => `${Math.round(value * 100)}%`;

const compactText = (value: string, maxLength = 360) =>
  value.length > maxLength ? `${value.slice(0, maxLength).trim()}...` : value;

const splitAdditionalUrls = (value: string) =>
  value
    .split(/[\n;]/)
    .map((url) => url.trim())
    .filter(Boolean);

const saveEndpointFor = (runEndpoint?: string | null) =>
  runEndpoint?.replace(/\/classify$/, "/classifications") ?? null;

const customerEndpointFor = (runEndpoint?: string | null) =>
  runEndpoint?.replace(/\/classify$/, "/customers") ?? null;

const detailEndpointFor = (historyEndpoint: string, id: string) =>
  `${historyEndpoint}/${id}`;

const formatDateTime = (value?: string | null) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
};

const StatusPill: React.FC<{ status: MCCClassificationOutput["status"] }> = ({
  status,
}) => {
  const styles = {
    success: "bg-[#DCFCE7] text-[#166534]",
    partial: "bg-[#FFF7ED] text-[#B45309]",
    failed: "bg-[#FEE2E2] text-[#B91C1C]",
  }[status];

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-[700] capitalize ${styles}`}
    >
      {status}
    </span>
  );
};

const Field: React.FC<{
  name: keyof MCCFormState;
  value: string;
  onChange: (name: keyof MCCFormState, value: string) => void;
  required?: boolean;
  type?: string;
  placeholder?: string;
  multiline?: boolean;
  className?: string;
}> = ({
  name,
  value,
  onChange,
  required,
  type = "text",
  placeholder,
  multiline,
  className,
}) => (
  <label className={`grid gap-1.5 ${className ?? ""}`}>
    <span className="text-[12px] font-[700] text-[#374151]">
      {fieldLabels[name]} {required ? "*" : ""}
    </span>
    {multiline ? (
      <textarea
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(name, event.target.value)}
        className={textareaClassName}
      />
    ) : (
      <input
        value={value}
        type={type}
        placeholder={placeholder}
        onChange={(event) => onChange(name, event.target.value)}
        className={inputClassName}
      />
    )}
  </label>
);

const Chip: React.FC<{
  children: React.ReactNode;
  tone?: "blue" | "green" | "amber" | "red" | "gray";
}> = ({ children, tone = "gray" }) => {
  const styles = {
    blue: "bg-[#EFF4FF] text-[#2E5DB0]",
    green: "bg-[#DCFCE7] text-[#166534]",
    amber: "bg-[#FFF7ED] text-[#B45309]",
    red: "bg-[#FEE2E2] text-[#B91C1C]",
    gray: "bg-[#F3F4F6] text-[#374151]",
  }[tone];

  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-[800] ${styles}`}
    >
      {children}
    </span>
  );
};

const customerLine = (result: MCCClassificationOutput) => {
  const customer = result.customer;
  const parts = [
    result.business_name || customer?.customer_name,
    `MID ${customer?.mid || result.mid}`,
    customer?.country_description,
    customer?.sign_up_date ? `Joined ${customer.sign_up_date}` : null,
  ].filter(Boolean);

  return parts.join(" | ");
};

const inputSummaryFor = (result: MCCClassificationOutput) => {
  const evidence = result.evidence;
  const signals = [
    evidence?.input_description ? "Description used" : null,
    evidence?.fetched_urls.length
      ? `${evidence.fetched_urls.length} URL${evidence.fetched_urls.length === 1 ? "" : "s"} fetched`
      : null,
    evidence?.failed_urls.length
      ? `${evidence.failed_urls.length} URL${evidence.failed_urls.length === 1 ? "" : "s"} failed`
      : null,
  ].filter(Boolean);

  return {
    title:
      result.business_name ||
      result.customer?.customer_name ||
      `MID ${result.mid}`,
    signals,
    detail:
      evidence?.input_description ||
      evidence?.website_summary ||
      "Classification used the available customer record and MCC catalog candidates.",
  };
};

const evidenceLinksFor = (
  classification: MCCClassificationOutput,
  mcc: MCCResult,
): RationaleEvidenceLink[] => {
  const evidence = classification.evidence;
  const catalogMatch = classification.candidate_mccs.find(
    (candidate) => candidate.code === mcc.code,
  );
  const links: RationaleEvidenceLink[] = [];

  if (classification.customer) {
    links.push({
      targetId: "mcc-evidence-customer",
      label: "Customer",
      source: "Internal customer record",
      detail: evidence?.customer_summary || customerLine(classification),
    });
  }

  if (evidence?.input_description) {
    links.push({
      targetId: "mcc-evidence-description",
      label: "Description",
      source: "Submitted merchant description",
      detail: evidence.input_description,
    });
  }

  if (evidence?.website_summary) {
    links.push({
      targetId: "mcc-evidence-website",
      label: "Website",
      source: "Fetched merchant website signal",
      detail: evidence.website_summary,
    });
  }

  evidence?.sources?.slice(0, 2).forEach((source) => {
    links.push({
      targetId: `mcc-evidence-source-${source.index}`,
      label: `Source ${source.index}`,
      source: source.title || source.url,
      detail: source.summary,
    });
  });

  if (catalogMatch) {
    links.push({
      targetId: `mcc-evidence-catalog-${mcc.code}`,
      label: "Catalog",
      source: `Visa MCC ${mcc.code}`,
      detail: catalogMatch.description,
    });
  }

  return links;
};

const EvidencePopover: React.FC<{
  item: RationaleEvidenceLink;
  onOpenEvidence: (targetId: string) => void;
}> = ({ item, onOpenEvidence }) => {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openCard = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
    }
    setOpen(true);
  };

  const closeCard = () => {
    closeTimer.current = setTimeout(() => setOpen(false), 140);
  };

  useEffect(
    () => () => {
      if (closeTimer.current) {
        clearTimeout(closeTimer.current);
      }
    },
    [],
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onMouseEnter={openCard}
          onMouseLeave={closeCard}
          onFocus={openCard}
          className="inline-flex h-[24px] items-center gap-1 rounded-full border border-[#2E5DB0]/20 bg-white px-2 text-[11px] font-[800] text-[#2E5DB0] transition hover:border-[#2E5DB0]/35 hover:bg-[#F8FAFF]"
        >
          <Link2 className="h-3 w-3" />
          {item.label}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="top"
        sideOffset={6}
        onMouseEnter={openCard}
        onMouseLeave={closeCard}
        className="w-[280px] rounded-[10px] border-[#D7E2FF] bg-white p-3 shadow-lg"
      >
        <div className="grid gap-2">
          <div>
            <p className="text-[11px] font-[800] uppercase text-[#2E5DB0]">
              {item.label} evidence
            </p>
            <p className="mt-0.5 text-[12px] font-[700] text-[#111827]">
              {item.source}
            </p>
          </div>
          <p className="max-h-[132px] overflow-y-auto text-[12px] leading-relaxed text-[#4B5563]">
            {compactText(item.detail)}
          </p>
          <a
            href={`#${item.targetId}`}
            onClick={(event) => {
              event.preventDefault();
              setOpen(false);
              onOpenEvidence(item.targetId);
            }}
            className="inline-flex h-[28px] items-center justify-center rounded-[8px] bg-[#EFF4FF] px-2 text-[11px] font-[800] text-[#2E5DB0] hover:bg-[#DDE8FF]"
          >
            View evidence
          </a>
        </div>
      </PopoverContent>
    </Popover>
  );
};

const EvidenceDetail: React.FC<{
  id: string;
  title: string;
  meta: string;
  children: React.ReactNode;
}> = ({ id, title, meta, children }) => (
  <section
    id={id}
    className="scroll-mt-3 rounded-[8px] border border-[#E1E3E2] bg-[#FAFAFA] px-2.5 py-2"
  >
    <div className="mb-1 flex items-center justify-between gap-2">
      <p className="text-[11px] font-[800] uppercase text-[#374151]">{title}</p>
      <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-[800] text-[#6B7280]">
        {meta}
      </span>
    </div>
    <div className="text-[12px] leading-relaxed text-[#4B5563]">{children}</div>
  </section>
);

const BusinessProfilePanel: React.FC<{ profile?: BusinessProfile | null }> = ({
  profile,
}) => {
  if (
    !profile?.business_description &&
    !profile?.products_and_services?.length &&
    !profile?.current_customers?.length &&
    !profile?.limitations?.length
  ) {
    return null;
  }

  return (
    <section className="rounded-[12px] border border-[#E1E3E2] bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] font-[800] uppercase text-[#111827]">
          Business profile
        </p>
        <Chip tone="blue">Deep research</Chip>
      </div>

      {profile.business_description && (
        <p className="whitespace-pre-line text-[13px] leading-[1.7] text-[#374151]">
          {profile.business_description}
        </p>
      )}

      {(profile.products_and_services?.length ||
        profile.current_customers?.length ||
        profile.limitations?.length) && (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {profile.products_and_services?.length ? (
            <div className="rounded-[10px] border border-[#E8EEF8] bg-[#FAFCFF] p-3">
              <p className="mb-2 text-[11px] font-[800] uppercase text-[#2E5DB0]">
                Products and services
              </p>
              <ul className="grid gap-2 text-[12px] leading-relaxed text-[#374151]">
                {profile.products_and_services.map((item) => (
                  <li key={item} className="min-w-0 break-words">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {profile.current_customers?.length ? (
            <div className="rounded-[10px] border border-[#E1E3E2] bg-[#FAFAFA] p-3">
              <p className="mb-2 text-[11px] font-[800] uppercase text-[#6B7280]">
                Customer segments
              </p>
              <ol className="grid list-decimal gap-1.5 pl-4 text-[12px] leading-relaxed text-[#374151]">
                {profile.current_customers.map((item) => (
                  <li key={item} className="min-w-0 break-words">
                    {item}
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          {profile.limitations?.length ? (
            <div className="rounded-[10px] border border-[#F5C98A] bg-[#FFF7ED] p-3 md:col-span-2">
              <p className="mb-2 text-[11px] font-[800] uppercase text-[#B45309]">
                Verification notes
              </p>
              <ul className="grid gap-1.5 text-[12px] leading-relaxed text-[#7C2D12]">
                {profile.limitations.map((item) => (
                  <li key={item} className="min-w-0 break-words">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
};

const ResearchChecksPanel: React.FC<{ checks?: ResearchCheck[] }> = ({
  checks,
}) => {
  if (!checks?.length) return null;

  const toneByStatus: Record<
    ResearchCheck["status"],
    "green" | "amber" | "red"
  > = {
    passed: "green",
    partial: "amber",
    failed: "red",
  };

  return (
    <section className="grid gap-2 md:grid-cols-2">
      {checks.map((check) => (
        <div
          key={`${check.name}-${check.status}`}
          className="rounded-[12px] border border-[#E1E3E2] bg-white p-3"
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <p className="min-w-0 text-[12px] font-[800] text-[#111827]">
              {check.name}
            </p>
            <Chip tone={toneByStatus[check.status]}>{check.status}</Chip>
          </div>
          <p className="text-[12px] leading-relaxed text-[#4B5563]">
            {check.summary}
          </p>
        </div>
      ))}
    </section>
  );
};

const StreamingRationale: React.FC<{ text: string }> = ({ text }) => {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [hasEnteredView, setHasEnteredView] = useState(false);
  const [visibleText, setVisibleText] = useState("");
  const chunks = useMemo(() => text.match(/\S+\s*/g) ?? [text], [text]);
  const isStreaming = hasEnteredView && visibleText.length < text.length;

  useEffect(() => {
    const node = textRef.current;
    if (!node) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const timer = window.setTimeout(() => setVisibleText(text), 0);
      return () => window.clearTimeout(timer);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setHasEnteredView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.35 },
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, [text]);

  useEffect(() => {
    if (!hasEnteredView) return;

    let index = 0;
    const timer = window.setInterval(() => {
      index += 2;
      setVisibleText(chunks.slice(0, index).join(""));

      if (index >= chunks.length) {
        window.clearInterval(timer);
      }
    }, 28);

    return () => window.clearInterval(timer);
  }, [chunks, hasEnteredView]);

  return (
    <p
      ref={textRef}
      aria-label={text}
      className="grid min-w-0 max-w-full border-l-2 border-[#2E5DB0] pl-2 text-[12px] leading-relaxed text-[#374151]"
    >
      <span
        aria-hidden
        className="invisible col-start-1 row-start-1 min-w-0 whitespace-pre-wrap break-words"
      >
        {text}
      </span>
      <span
        aria-hidden
        className="col-start-1 row-start-1 min-w-0 whitespace-pre-wrap break-words"
      >
        {visibleText}
        {isStreaming && (
          <span className="ml-0.5 inline-block h-3 w-px translate-y-0.5 bg-[#2E5DB0]" />
        )}
      </span>
    </p>
  );
};

const MCCRow: React.FC<{
  result: MCCResult;
  label: string;
  primary?: boolean;
  selected?: boolean;
  onSelect?: (code: string) => void;
  reviewRecommended?: boolean;
  evidenceLinks?: RationaleEvidenceLink[];
  onOpenEvidence: (targetId: string) => void;
}> = ({
  result,
  label,
  primary,
  selected,
  onSelect,
  reviewRecommended,
  evidenceLinks = [],
  onOpenEvidence,
}) => (
  <details
    open={primary || selected}
    className={`min-w-0 overflow-hidden rounded-[10px] border ${
      selected
        ? "border-[#006D37]/35 bg-[#F0FDF4]"
        : primary
          ? "border-[#006D37]/25 bg-[#F0FDF4]"
          : "border-[#E1E3E2] bg-white"
    }`}
  >
    <summary className="grid cursor-pointer list-none gap-2 px-3 py-3">
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-[800] uppercase text-[#6B7280]">
            {label}
          </span>
          <Chip tone={selected || primary ? "green" : "blue"}>
            {confidencePct(result.confidence)}
          </Chip>
          {selected && <Chip tone="green">Selected</Chip>}
          {result.restricted && <Chip tone="red">Restricted</Chip>}
        </div>
        {onSelect && (
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onSelect(result.code);
            }}
            className={`h-[26px] shrink-0 rounded-[8px] border px-2 text-[11px] font-[800] transition ${
              selected
                ? "border-[#006D37]/20 bg-[#DCFCE7] text-[#166534]"
                : "border-[#D7E2FF] bg-white text-[#2E5DB0] hover:bg-[#EFF4FF]"
            }`}
          >
            {selected ? "Selected" : "Select"}
          </button>
        )}
      </div>
      <div className="grid min-w-0 grid-cols-[auto_1fr] items-start gap-3">
        <span className="text-[24px] font-[800] leading-none text-[#111827]">
          {result.code}
        </span>
        <span className="min-w-0 break-words text-[13px] font-[800] leading-snug text-[#374151]">
          {result.name}
        </span>
      </div>
      {result.restricted && (
        <div className="flex min-w-0 items-start gap-2 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] px-2 py-1.5 text-[11px] font-[700] leading-snug text-[#B91C1C]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
          <span className="min-w-0 break-words">
            Restricted MCC: requires enhanced compliance review before use.
            {result.restriction_reason ? ` ${result.restriction_reason}` : ""}
          </span>
        </div>
      )}
    </summary>
    <div className="min-w-0 border-t border-[#E1E3E2]/80 px-3 py-2">
      <div className="min-w-0 rounded-[8px] border border-[#2E5DB0]/15 bg-[#EFF4FF]/70 p-2">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-[800] uppercase text-[#2E5DB0]">
            <Sparkles className="h-3 w-3" />
            AI rationale
          </span>
          {reviewRecommended && <Chip tone="amber">Review recommended</Chip>}
        </div>
        <StreamingRationale
          key={result.justification}
          text={result.justification}
        />
        <p className="mt-1.5 text-[10px] font-[700] text-[#6B7280]">
          Generated from customer data, merchant signals, and MCC catalog
          matches.
        </p>
        {evidenceLinks.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#2E5DB0]/10 pt-2">
            <span className="text-[10px] font-[800] uppercase text-[#2E5DB0]">
              Evidence
            </span>
            {evidenceLinks.map((item) => (
              <EvidencePopover
                key={`${result.code}-${item.targetId}`}
                item={item}
                onOpenEvidence={onOpenEvidence}
              />
            ))}
          </div>
        )}
      </div>
      {result.restriction_reason && (
        <p className="mt-2 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] px-2 py-1.5 text-[12px] font-[600] leading-relaxed text-[#B91C1C]">
          {result.restriction_reason}
        </p>
      )}
    </div>
  </details>
);

export const MccClassificationPanel: React.FC<MccClassificationPanelProps> = ({
  process,
  onDashboard,
}) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [form, setForm] = useState<MCCFormState>(initialForm);
  const [result, setResult] = useState<MCCClassificationOutput | null>(null);
  const [history, setHistory] = useState<MCCClassificationHistoryItem[]>([]);
  const [customerLookup, setCustomerLookup] = useState<CustomerProfile | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [customerLookupError, setCustomerLookupError] = useState<string | null>(
    null,
  );
  const [selectedMccCode, setSelectedMccCode] = useState<string | null>(null);
  const [saveConflict, setSaveConflict] = useState(false);
  const [restrictedAcknowledged, setRestrictedAcknowledged] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [isSavedDetailLoading, setIsSavedDetailLoading] = useState(false);
  const [isCustomerLookupLoading, setIsCustomerLookupLoading] = useState(false);
  const [isEvidenceOpen, setIsEvidenceOpen] = useState(false);
  const [isInputEditorOpen, setIsInputEditorOpen] = useState(true);
  const lastPrefilledDescription = useRef<string | null>(null);
  const latestForm = useRef(form);

  const saveEndpoint = saveEndpointFor(process.run_endpoint);
  const customerEndpoint = customerEndpointFor(process.run_endpoint);
  const classificationId = searchParams.get("classification");
  const requiredFieldsReady = useMemo(
    () =>
      Boolean(
        form.mid.trim() &&
        form.business_url.trim() &&
        form.business_description.trim(),
      ),
    [form.business_description, form.business_url, form.mid],
  );
  const mccOptions = useMemo(() => {
    if (!result?.primary_mcc) return [];
    return [result.primary_mcc, ...(result.secondary_mccs ?? [])].filter(
      Boolean,
    );
  }, [result]);
  const selectedMcc = useMemo(
    () =>
      mccOptions.find((option) => option.code === selectedMccCode) ??
      mccOptions[0] ??
      null,
    [mccOptions, selectedMccCode],
  );
  const inputSummary = useMemo(
    () => (result ? inputSummaryFor(result) : null),
    [result],
  );
  const catalogEvidence = useMemo(() => {
    if (!result) return [];

    const visibleCodes = new Set<string>();
    mccOptions.forEach((option) => visibleCodes.add(option.code));

    return result.candidate_mccs.filter((candidate) =>
      visibleCodes.has(candidate.code),
    );
  }, [mccOptions, result]);

  const updateField = (name: keyof MCCFormState, value: string) => {
    setForm((current) => ({ ...current, [name]: value }));
    if (name === "mid") {
      setCustomerLookup(null);
      setCustomerLookupError(null);
    }
  };

  useEffect(() => {
    latestForm.current = form;
  }, [form]);

  const openEvidence = useCallback((targetId: string) => {
    setIsEvidenceOpen(true);
    window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 0);
  }, []);

  useEffect(() => {
    const mid = form.mid.trim();
    if (!customerEndpoint || !mid || !isInputEditorOpen) {
      setIsCustomerLookupLoading(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsCustomerLookupLoading(true);
      setCustomerLookupError(null);

      try {
        const response = await apiClient.get<CustomerProfile>(
          `${customerEndpoint}/${encodeURIComponent(mid)}`,
        );
        if (cancelled) return;

        setCustomerLookup(response.data);
        const dbDescription = response.data.business_description?.trim();
        const currentDescription =
          latestForm.current.business_description.trim();
        const canPrefill =
          dbDescription &&
          (!currentDescription ||
            currentDescription === lastPrefilledDescription.current);

        if (canPrefill) {
          lastPrefilledDescription.current = dbDescription;
          setForm((current) => ({
            ...current,
            business_description: dbDescription,
          }));
        }
      } catch (err) {
        if (cancelled) return;
        setCustomerLookup(null);
        setCustomerLookupError(
          extractErrorMessage(
            err,
            "Unable to resolve MID from customer records.",
          ),
        );
      } finally {
        if (!cancelled) {
          setIsCustomerLookupLoading(false);
        }
      }
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [customerEndpoint, form.mid, isInputEditorOpen]);

  const refreshHistory = useCallback(async () => {
    if (!saveEndpoint) return;
    setIsHistoryLoading(true);
    setHistoryError(null);
    try {
      const response =
        await apiClient.get<MCCClassificationHistoryItem[]>(saveEndpoint);
      setHistory(response.data);
    } catch (err) {
      setHistoryError(
        extractErrorMessage(err, "Unable to load saved classifications."),
      );
    } finally {
      setIsHistoryLoading(false);
    }
  }, [saveEndpoint]);

  const openSavedClassification = useCallback(
    async (id: string, syncUrl = true) => {
      if (!saveEndpoint) return;
      setIsSavedDetailLoading(true);
      setError(null);
      setSaveError(null);
      try {
        const response = await apiClient.get<MCCClassificationOutput>(
          detailEndpointFor(saveEndpoint, id),
        );
        setResult(response.data);
        setSelectedMccCode(response.data.primary_mcc?.code ?? null);
        setSaveConflict(false);
        setRestrictedAcknowledged(false);
        setIsEvidenceOpen(false);
        setIsInputEditorOpen(false);
        if (syncUrl) {
          router.push(
            `/dashboard/run-process?id=${process.id}&classification=${id}`,
            { scroll: false },
          );
        }
      } catch (err) {
        setHistoryError(
          extractErrorMessage(err, "Unable to open saved classification."),
        );
      } finally {
        setIsSavedDetailLoading(false);
      }
    },
    [process.id, router, saveEndpoint],
  );

  const reset = () => {
    setForm(initialForm);
    setResult(null);
    setError(null);
    setSaveError(null);
    setCustomerLookup(null);
    setCustomerLookupError(null);
    setSelectedMccCode(null);
    setSaveConflict(false);
    setRestrictedAcknowledged(false);
    setIsEvidenceOpen(false);
    setIsInputEditorOpen(true);
  };

  const submit = async () => {
    if (!process.run_endpoint || !requiredFieldsReady) return;

    setIsSubmitting(true);
    setError(null);
    setSaveError(null);
    setResult(null);
    setSelectedMccCode(null);
    setSaveConflict(false);
    setRestrictedAcknowledged(false);
    setIsEvidenceOpen(false);

    try {
      const additionalUrls = splitAdditionalUrls(form.additional_urls);
      const response = await apiClient.post<MCCClassificationOutput>(
        process.run_endpoint,
        {
          mid: form.mid.trim(),
          business_url: form.business_url.trim(),
          business_description: form.business_description.trim(),
          additional_urls:
            additionalUrls.length > 0 ? additionalUrls : undefined,
        },
        { timeout: MCC_CLASSIFICATION_TIMEOUT_MS },
      );
      setResult(response.data);
      setSelectedMccCode(response.data.primary_mcc?.code ?? null);
      setIsInputEditorOpen(false);
    } catch (err) {
      setError(extractErrorMessage(err, "MCC classification failed."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const saveClassification = async (override = false) => {
    if (!result || !selectedMcc || !saveEndpoint || result.saved) return;
    if (selectedMcc.restricted && !restrictedAcknowledged) {
      setSaveError("Confirm the restricted MCC warning before saving.");
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveConflict(false);

    try {
      const response = await apiClient.post<ClassificationSaveResponse>(
        saveEndpoint,
        {
          classification: result,
          selected_mcc_code: selectedMcc.code,
          override,
        },
      );
      setResult((current) =>
        current
          ? {
              ...current,
              primary_mcc: selectedMcc,
              secondary_mccs: mccOptions
                .filter((option) => option.code !== selectedMcc.code)
                .slice(0, 3),
              saved: response.data.saved,
              saved_id: response.data.id,
              saved_at: response.data.saved_at,
            }
          : current,
      );
      await refreshHistory();
      router.push(
        `/dashboard/run-process?id=${process.id}&classification=${response.data.id}`,
        { scroll: false },
      );
    } catch (err) {
      const statusCode =
        typeof err === "object" && err && "response" in err
          ? (err as { response?: { status?: number } }).response?.status
          : undefined;
      if (statusCode === 409) {
        setSaveConflict(true);
        setSaveError(
          "This MID already has a saved classification. Confirm override to update it.",
        );
      } else {
        setSaveError(
          extractErrorMessage(err, "Unable to save classification."),
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  useEffect(() => {
    setRestrictedAcknowledged(false);
    setSaveConflict(false);
    setSaveError(null);
  }, [selectedMccCode]);

  useEffect(() => {
    if (!classificationId) return;
    openSavedClassification(classificationId, false);
  }, [classificationId, openSavedClassification]);

  return (
    <div className="flex h-full min-w-0 flex-col gap-4">
      {inputSummary && !isInputEditorOpen && (
        <div className="rounded-[10px] border border-[#E1E3E2] bg-white px-3 py-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-[800] uppercase text-[#6B7280]">
                Inputs used
              </p>
              <p className="mt-0.5 truncate text-[13px] font-[800] text-[#111827]">
                {inputSummary.title}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsInputEditorOpen(true)}
              className="h-[28px] shrink-0 rounded-[8px] border border-[#E1E3E2] bg-white px-2 text-[11px] font-[800] text-[#374151] hover:bg-[#F3F4F6]"
            >
              Edit inputs
            </button>
          </div>
          <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-[#6B7280]">
            {inputSummary.detail}
          </p>
          {inputSummary.signals.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {inputSummary.signals.map((signal) => (
                <Chip key={signal} tone="blue">
                  {signal}
                </Chip>
              ))}
            </div>
          )}
        </div>
      )}

      {(!result || isInputEditorOpen) && (
        <>
          <div className="rounded-[10px] border border-[#2E5DB0]/20 bg-[#EFF4FF] p-3.5 text-[13px] leading-relaxed text-[#2E5DB0]">
            {process.description}
          </div>

          <div className="grid gap-3 rounded-[12px] border border-[#F3F4F6] bg-[#FAFAFA] p-4 lg:grid-cols-2">
            <Field
              name="mid"
              value={form.mid}
              onChange={updateField}
              required
              placeholder="2946420"
            />
            <Field
              name="business_url"
              value={form.business_url}
              onChange={updateField}
              required
              type="url"
              placeholder="https://merchant.example"
            />
            {(isCustomerLookupLoading ||
              customerLookup ||
              customerLookupError) && (
              <div
                className={`rounded-[10px] border px-3 py-2 lg:col-span-2 ${
                  customerLookupError
                    ? "border-[#FECACA] bg-[#FEF2F2]"
                    : "border-[#D7E2FF] bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-[800] uppercase text-[#6B7280]">
                      Customer record
                    </p>
                    <p
                      className={`mt-0.5 min-w-0 break-words text-[12px] font-[800] ${
                        customerLookupError
                          ? "text-[#B91C1C]"
                          : "text-[#111827]"
                      }`}
                    >
                      {isCustomerLookupLoading
                        ? "Resolving MID..."
                        : customerLookupError ||
                          customerLookup?.customer_name ||
                          "Customer found"}
                    </p>
                  </div>
                  {customerLookup?.found && <Chip tone="green">Found</Chip>}
                </div>
                {customerLookup?.business_description && (
                  <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-[#6B7280]">
                    {customerLookup.business_description}
                  </p>
                )}
              </div>
            )}
            <Field
              name="business_description"
              value={form.business_description}
              onChange={updateField}
              required
              multiline
              className="lg:col-span-2"
              placeholder="Consumer electronics retailer selling laptops, phones, tablets, TVs, and accessories"
            />
            <Field
              name="additional_urls"
              value={form.additional_urls}
              onChange={updateField}
              multiline
              className="lg:col-span-2"
              placeholder="Optional. Separate URLs with semicolons or new lines"
            />
          </div>
        </>
      )}

      {error && (
        <div className="flex gap-2 rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] p-3 text-[12px] font-[600] text-[#B91C1C]">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <details className="rounded-[10px] border border-[#E1E3E2] bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2">
          <span className="text-[12px] font-[800] text-[#111827]">
            Saved classifications
          </span>
          <div className="flex items-center gap-1.5">
            {isHistoryLoading && <Chip tone="gray">Loading</Chip>}
            <Chip tone={history.length > 0 ? "blue" : "gray"}>
              {history.length}
            </Chip>
          </div>
        </summary>
        <div className="max-h-[190px] overflow-y-auto border-t border-[#E1E3E2]/80 p-2">
          {historyError && (
            <div className="mb-2 rounded-[8px] bg-[#FEF2F2] px-2 py-1.5 text-[11px] font-[700] text-[#B91C1C]">
              {historyError}
            </div>
          )}
          {history.length === 0 && !isHistoryLoading ? (
            <p className="px-1 py-1 text-[12px] font-[600] text-[#6B7280]">
              No saved classifications yet.
            </p>
          ) : (
            <div className="grid gap-1.5">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openSavedClassification(item.id)}
                  className={`grid gap-1 rounded-[8px] border px-2 py-2 text-left transition hover:bg-[#FAFAFA] ${
                    result?.saved_id === item.id
                      ? "border-[#006D37]/30 bg-[#F0FDF4]"
                      : "border-[#F3F4F6] bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[12px] font-[800] text-[#111827]">
                      {item.merchant_name || `MID ${item.mid}`}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      {item.restricted_flag && (
                        <Chip tone="red">Restricted</Chip>
                      )}
                      <Chip tone="blue">
                        {item.primary_mcc_code} |{" "}
                        {confidencePct(item.primary_mcc_confidence)}
                      </Chip>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[11px] font-[600] text-[#6B7280]">
                      {item.primary_mcc_name}
                    </span>
                    <span className="shrink-0 text-[10px] font-[700] text-[#9CA3AF]">
                      {formatDateTime(item.update_date || item.saved_at)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </details>

      {result && (
        <div className="grid min-w-0 gap-4">
          <div className="rounded-[10px] border border-[#E1E3E2] bg-white px-3 py-2.5">
            <div className="mb-2 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                {result.status === "failed" ? (
                  <AlertTriangle className="h-4 w-4 text-[#B91C1C]" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-[#006D37]" />
                )}
                <p className="truncate text-[13px] font-[800] text-[#111827]">
                  MCC complete
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-1.5">
                <StatusPill status={result.status} />
                <Chip tone={result.saved ? "green" : "gray"}>
                  {result.saved ? "Saved" : "Unsaved"}
                </Chip>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Chip tone="gray">Catalog {result.catalog_version}</Chip>
              <Chip tone="gray">Agent {result.agent_version}</Chip>
              {result.primary_mcc && (
                <Chip tone="green">
                  {selectedMcc?.code || result.primary_mcc.code} |{" "}
                  {confidencePct(
                    selectedMcc?.confidence ?? result.primary_mcc.confidence,
                  )}
                </Chip>
              )}
            </div>
          </div>

          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(380px,0.85fr)] lg:items-start">
            <div className="grid min-w-0 gap-3">
              {result.customer && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E1E3E2] bg-white px-3 py-2">
                  <p className="min-w-0 break-words text-[12px] font-[700] text-[#111827]">
                    {customerLine(result)}
                  </p>
                  <Chip tone={result.customer.found ? "green" : "amber"}>
                    {result.customer.found ? "Found" : "Not found"}
                  </Chip>
                </div>
              )}

              {result.errors.length > 0 && (
                <div className="rounded-[10px] border border-[#F5C98A] bg-[#FFF7ED] px-3 py-2 text-[12px] font-[600] leading-relaxed text-[#B45309]">
                  {result.errors.join(" ")}
                </div>
              )}

              <BusinessProfilePanel profile={result.business_profile} />

              <ResearchChecksPanel checks={result.research_checks} />

              {(result.evidence || catalogEvidence.length > 0) && (
                <details
                  id="mcc-evidence"
                  open={isEvidenceOpen}
                  onToggle={(event) =>
                    setIsEvidenceOpen(event.currentTarget.open)
                  }
                  className="rounded-[10px] border border-[#E1E3E2] bg-white"
                >
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-1.5 px-3 py-2">
                    <span className="mr-1 text-[12px] font-[800] text-[#111827]">
                      Evidence
                    </span>
                    <Chip
                      tone={
                        result.evidence?.input_description ? "green" : "gray"
                      }
                    >
                      {result.evidence?.input_description
                        ? "Description used"
                        : "No description"}
                    </Chip>
                    <Chip tone="blue">
                      {result.evidence?.fetched_urls.length ?? 0} fetched
                    </Chip>
                    <Chip
                      tone={
                        result.evidence?.failed_urls.length ? "amber" : "gray"
                      }
                    >
                      {result.evidence?.failed_urls.length ?? 0} failed
                    </Chip>
                    {(result.evidence?.sources?.length ?? 0) > 0 && (
                      <Chip tone="blue">
                        {result.evidence?.sources?.length} source
                        {result.evidence?.sources?.length === 1 ? "" : "s"}
                      </Chip>
                    )}
                    <Chip tone="gray">
                      {result.candidate_mccs.length} candidates
                    </Chip>
                  </summary>
                  <div className="grid gap-2 border-t border-[#E1E3E2]/80 p-2">
                    {result.customer && (
                      <EvidenceDetail
                        id="mcc-evidence-customer"
                        title="Customer"
                        meta="Internal"
                      >
                        <p className="whitespace-pre-wrap">
                          {result.evidence?.customer_summary ||
                            customerLine(result)}
                        </p>
                      </EvidenceDetail>
                    )}

                    {result.evidence?.input_description && (
                      <EvidenceDetail
                        id="mcc-evidence-description"
                        title="Description"
                        meta="Submitted"
                      >
                        <p>{result.evidence.input_description}</p>
                      </EvidenceDetail>
                    )}

                    {result.evidence?.website_summary && (
                      <EvidenceDetail
                        id="mcc-evidence-website"
                        title="Website"
                        meta={`${result.evidence.fetched_urls.length} fetched`}
                      >
                        <p>{result.evidence.website_summary}</p>
                        {result.evidence.fetched_urls.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {result.evidence.fetched_urls.map((url) => (
                              <a
                                key={url}
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                className="max-w-full break-all rounded-full bg-white px-2 py-0.5 text-[10px] font-[800] text-[#2E5DB0] hover:bg-[#EFF4FF]"
                              >
                                {url}
                              </a>
                            ))}
                          </div>
                        )}
                      </EvidenceDetail>
                    )}

                    {result.evidence?.sources?.map((source) => (
                      <EvidenceDetail
                        key={`${source.index}-${source.url}`}
                        id={`mcc-evidence-source-${source.index}`}
                        title={source.title || `Source ${source.index}`}
                        meta={`Source ${source.index}`}
                      >
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                          className="mb-1.5 block max-w-full break-all text-[11px] font-[800] text-[#2E5DB0] hover:underline"
                        >
                          {source.url}
                        </a>
                        <p>{source.summary}</p>
                        {source.extracted_fields?.length ? (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {source.extracted_fields.map((field) => (
                              <Chip
                                key={`${source.index}-${field}`}
                                tone="gray"
                              >
                                {field}
                              </Chip>
                            ))}
                          </div>
                        ) : null}
                      </EvidenceDetail>
                    ))}

                    {catalogEvidence.map((candidate) => (
                      <EvidenceDetail
                        key={candidate.code}
                        id={`mcc-evidence-catalog-${candidate.code}`}
                        title={`${candidate.code} ${candidate.name}`}
                        meta="Catalog"
                      >
                        <p>{candidate.description}</p>
                        {candidate.restriction_reason && (
                          <p className="mt-1.5 font-[700] text-[#B91C1C]">
                            {candidate.restriction_reason}
                          </p>
                        )}
                      </EvidenceDetail>
                    ))}
                  </div>
                </details>
              )}
            </div>

            <div className="grid min-w-0 gap-3 lg:sticky lg:top-0">
              {mccOptions.length > 0 ? (
                <div className="grid gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-[800] uppercase text-[#6B7280]">
                      MCC options
                    </p>
                    <span className="text-[11px] font-[700] text-[#6B7280]">
                      {selectedMcc
                        ? `${selectedMcc.code} will be saved`
                        : "Highest confidence auto-selected"}
                    </span>
                  </div>
                  {mccOptions.map((option, index) => (
                    <MCCRow
                      key={option.code}
                      result={option}
                      label={
                        index === 0 ? "Recommended" : `Option ${index + 1}`
                      }
                      primary={index === 0}
                      selected={
                        (selectedMcc?.code ?? result.primary_mcc?.code) ===
                        option.code
                      }
                      onSelect={(code) => setSelectedMccCode(code)}
                      reviewRecommended={
                        result.status === "partial" || option.confidence < 0.75
                      }
                      evidenceLinks={evidenceLinksFor(result, option)}
                      onOpenEvidence={openEvidence}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] font-[600] text-[#B91C1C]">
                  No primary MCC was returned.
                </div>
              )}

              {saveError && (
                <div className="flex gap-2 rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] font-[600] text-[#B91C1C]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <div className="grid gap-2">
                    <span>{saveError}</span>
                    {saveConflict && (
                      <button
                        type="button"
                        onClick={() => saveClassification(true)}
                        disabled={isSaving}
                        className="h-[30px] rounded-[8px] bg-[#B91C1C] px-3 text-[12px] font-[800] text-white transition hover:bg-[#991B1B] disabled:opacity-50"
                      >
                        Override existing classification
                      </button>
                    )}
                  </div>
                </div>
              )}

              {selectedMcc?.restricted && !result.saved && (
                <label className="flex gap-2 rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] font-[700] leading-relaxed text-[#B91C1C]">
                  <input
                    type="checkbox"
                    checked={restrictedAcknowledged}
                    onChange={(event) =>
                      setRestrictedAcknowledged(event.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 rounded border-[#FCA5A5] text-[#B91C1C] focus:ring-[#B91C1C]"
                  />
                  <span>
                    Confirm restricted MCC {selectedMcc.code}.{" "}
                    {selectedMcc.restriction_reason ||
                      "This classification requires enhanced compliance review."}
                  </span>
                </label>
              )}

              {result.saved && (
                <div className="rounded-[10px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] font-[700] text-[#166534]">
                  Classification saved.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mt-auto flex flex-col gap-2 border-t border-[#E1E3E2] pt-3 sm:items-end">
        {selectedMcc && !result?.saved && (
          <CustomButton
            title={isSaving ? "Saving..." : "Save Classification"}
            onClick={() => saveClassification(false)}
            isLoading={isSaving}
            disabled={
              isSaving ||
              !saveEndpoint ||
              (selectedMcc.restricted && !restrictedAcknowledged)
            }
            icon={<SaveIcon className="h-4 w-4" />}
            showIcon
            textClassName="!text-[0.875rem] font-[700]"
            className="w-full rounded-[8px] !h-[40px] !bg-[#006D37] hover:!bg-[#00552B] hover:!text-white disabled:opacity-50 sm:w-[280px]"
          />
        )}
        {isSavedDetailLoading && (
          <div className="w-full rounded-[8px] border border-[#E1E3E2] bg-white py-2 text-center text-[12px] font-[700] text-[#6B7280] sm:w-[280px]">
            Loading saved classification...
          </div>
        )}
        {(!result || isInputEditorOpen) && (
          <CustomButton
            title={isSubmitting ? "Classifying..." : "Classify Merchant"}
            onClick={submit}
            isLoading={isSubmitting}
            disabled={isSubmitting || !requiredFieldsReady}
            textClassName="!text-[0.875rem] font-[700]"
            className="w-full rounded-[8px] !h-[40px] !bg-[#F5A623] hover:!bg-[#D4911A] hover:!text-white disabled:opacity-50 sm:w-[280px]"
          />
        )}
        <div className="grid w-full grid-cols-2 gap-2 sm:w-[360px]">
          <button
            type="button"
            onClick={reset}
            className="flex h-[40px] items-center justify-center gap-1.5 rounded-[8px] border border-[#E1E3E2] bg-white text-[13px] font-[600] text-[#5B5F5E] hover:bg-[#F3F3F3]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={onDashboard}
            className="flex h-[40px] items-center justify-center gap-1.5 rounded-[8px] border border-[#E1E3E2] bg-white text-[13px] font-[600] text-[#5B5F5E] hover:bg-[#F3F3F3]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};
