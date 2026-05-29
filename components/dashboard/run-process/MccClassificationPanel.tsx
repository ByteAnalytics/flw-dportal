"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  sign_up_date?: string | null;
  country_description?: string | null;
  found: boolean;
}

interface EvidenceSummary {
  customer_summary?: string | null;
  input_description?: string | null;
  website_summary?: string | null;
  fetched_urls: string[];
  failed_urls: string[];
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
}

interface MCCClassificationHistoryItem {
  id: string;
  mid: string;
  business_name?: string | null;
  customer_name?: string | null;
  primary_mcc_code: string;
  primary_mcc_name: string;
  primary_mcc_confidence: number;
  status: string;
  saved_at: string;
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
}> = ({ name, value, onChange, required, type = "text", placeholder, multiline }) => (
  <label className="grid gap-1.5">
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
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-[800] ${styles}`}>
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
    title: result.business_name || result.customer?.customer_name || `MID ${result.mid}`,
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
  reviewRecommended?: boolean;
  evidenceLinks?: RationaleEvidenceLink[];
  onOpenEvidence: (targetId: string) => void;
}> = ({
  result,
  label,
  primary,
  reviewRecommended,
  evidenceLinks = [],
  onOpenEvidence,
}) => (
  <details
    open={primary}
    className={`min-w-0 overflow-hidden rounded-[10px] border ${
      primary ? "border-[#006D37]/25 bg-[#F0FDF4]" : "border-[#E1E3E2] bg-white"
    }`}
  >
    <summary className="grid cursor-pointer list-none gap-2 px-3 py-3">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-[800] uppercase text-[#6B7280]">
          {label}
        </span>
        <Chip tone={primary ? "green" : "blue"}>
          {confidencePct(result.confidence)}
        </Chip>
        {result.restricted && <Chip tone="red">Restricted</Chip>}
      </div>
      <div className="grid min-w-0 grid-cols-[auto_1fr] items-start gap-3">
        <span className="text-[24px] font-[800] leading-none text-[#111827]">
          {result.code}
        </span>
        <span className="min-w-0 break-words text-[13px] font-[800] leading-snug text-[#374151]">
          {result.name}
        </span>
      </div>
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
        <StreamingRationale key={result.justification} text={result.justification} />
        <p className="mt-1.5 text-[10px] font-[700] text-[#6B7280]">
          Generated from customer data, merchant signals, and MCC catalog matches.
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
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [isSavedDetailLoading, setIsSavedDetailLoading] = useState(false);
  const [isEvidenceOpen, setIsEvidenceOpen] = useState(false);
  const [isInputEditorOpen, setIsInputEditorOpen] = useState(true);

  const saveEndpoint = saveEndpointFor(process.run_endpoint);
  const classificationId = searchParams.get("classification");
  const hasMerchantSignal = Boolean(
    form.business_url.trim() || form.business_description.trim(),
  );
  const requiredFieldsReady = useMemo(
    () => Boolean(form.mid.trim() && hasMerchantSignal),
    [form.mid, hasMerchantSignal],
  );
  const inputSummary = useMemo(
    () => (result ? inputSummaryFor(result) : null),
    [result],
  );
  const catalogEvidence = useMemo(() => {
    if (!result) return [];

    const visibleCodes = new Set<string>();
    if (result.primary_mcc?.code) {
      visibleCodes.add(result.primary_mcc.code);
    }

    return result.candidate_mccs.filter((candidate) =>
      visibleCodes.has(candidate.code),
    );
  }, [result]);

  const updateField = (name: keyof MCCFormState, value: string) => {
    setForm((current) => ({ ...current, [name]: value }));
  };

  const openEvidence = useCallback((targetId: string) => {
    setIsEvidenceOpen(true);
    window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 0);
  }, []);

  const refreshHistory = useCallback(async () => {
    if (!saveEndpoint) return;
    setIsHistoryLoading(true);
    setHistoryError(null);
    try {
      const response =
        await apiClient.get<MCCClassificationHistoryItem[]>(saveEndpoint);
      setHistory(response.data);
    } catch (err) {
      setHistoryError(extractErrorMessage(err, "Unable to load saved classifications."));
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
        setIsEvidenceOpen(false);
        setIsInputEditorOpen(false);
        if (syncUrl) {
          router.push(
            `/dashboard/run-process?id=${process.id}&classification=${id}`,
            { scroll: false },
          );
        }
      } catch (err) {
        setHistoryError(extractErrorMessage(err, "Unable to open saved classification."));
      } finally {
        setIsSavedDetailLoading(false);
      }
    },
    [process.id, router, saveEndpoint],
  );

  const reset = () => {
    setResult(null);
    setError(null);
    setSaveError(null);
    setIsEvidenceOpen(false);
    setIsInputEditorOpen(true);
  };

  const submit = async () => {
    if (!process.run_endpoint || !requiredFieldsReady) return;

    setIsSubmitting(true);
    setError(null);
    setSaveError(null);
    setResult(null);
    setIsEvidenceOpen(false);
    setIsInputEditorOpen(true);

    try {
      const additionalUrls = splitAdditionalUrls(form.additional_urls);
      const response = await apiClient.post<MCCClassificationOutput>(
        process.run_endpoint,
        {
          mid: form.mid.trim(),
          business_url: form.business_url.trim() || undefined,
          business_description: form.business_description.trim() || undefined,
          additional_urls: additionalUrls.length > 0 ? additionalUrls : undefined,
        },
      );
      setResult(response.data);
      setIsInputEditorOpen(false);
    } catch (err) {
      setError(extractErrorMessage(err, "MCC classification failed."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const saveClassification = async () => {
    if (!result || !result.primary_mcc || !saveEndpoint || result.saved) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      const response = await apiClient.post<ClassificationSaveResponse>(
        saveEndpoint,
        result,
      );
      setResult((current) =>
        current
          ? {
              ...current,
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
      setSaveError(extractErrorMessage(err, "Unable to save classification."));
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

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

          <div className="grid gap-3 rounded-[12px] border border-[#F3F4F6] bg-[#FAFAFA] p-3.5">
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
              type="url"
              placeholder="https://merchant.example"
            />
            <Field
              name="business_description"
              value={form.business_description}
              onChange={updateField}
              multiline
              placeholder="Consumer electronics retailer selling laptops, phones, tablets, TVs, and accessories"
            />
            <Field
              name="additional_urls"
              value={form.additional_urls}
              onChange={updateField}
              multiline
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
            <Chip tone={history.length > 0 ? "blue" : "gray"}>{history.length}</Chip>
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
                      {item.business_name || item.customer_name || `MID ${item.mid}`}
                    </span>
                    <Chip tone="blue">
                      {item.primary_mcc_code} | {confidencePct(item.primary_mcc_confidence)}
                    </Chip>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[11px] font-[600] text-[#6B7280]">
                      {item.primary_mcc_name}
                    </span>
                    <span className="shrink-0 text-[10px] font-[700] text-[#9CA3AF]">
                      {formatDateTime(item.saved_at)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </details>

      {result && (
        <div className="grid min-w-0 gap-2.5">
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
                  {result.primary_mcc.code} | {confidencePct(result.primary_mcc.confidence)}
                </Chip>
              )}
            </div>
          </div>

          {result.customer && (
            <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E1E3E2] bg-white px-3 py-2">
              <p className="min-w-0 truncate text-[12px] font-[700] text-[#111827]">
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

          {(result.evidence || catalogEvidence.length > 0) && (
            <details
              id="mcc-evidence"
              open={isEvidenceOpen}
              onToggle={(event) => setIsEvidenceOpen(event.currentTarget.open)}
              className="rounded-[10px] border border-[#E1E3E2] bg-white"
            >
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-1.5 px-3 py-2">
                <span className="mr-1 text-[12px] font-[800] text-[#111827]">
                  Evidence
                </span>
                <Chip tone={result.evidence?.input_description ? "green" : "gray"}>
                  {result.evidence?.input_description ? "Description used" : "No description"}
                </Chip>
                <Chip tone="blue">{result.evidence?.fetched_urls.length ?? 0} fetched</Chip>
                <Chip tone={result.evidence?.failed_urls.length ? "amber" : "gray"}>
                  {result.evidence?.failed_urls.length ?? 0} failed
                </Chip>
                <Chip tone="gray">{result.candidate_mccs.length} candidates</Chip>
              </summary>
              <div className="grid gap-2 border-t border-[#E1E3E2]/80 p-2">
                {result.customer && (
                  <EvidenceDetail
                    id="mcc-evidence-customer"
                    title="Customer"
                    meta="Internal"
                  >
                    <p className="whitespace-pre-wrap">
                      {result.evidence?.customer_summary || customerLine(result)}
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

          {result.primary_mcc ? (
            <div className="grid gap-1.5">
              <p className="text-[11px] font-[800] uppercase text-[#6B7280]">
                Recommended
              </p>
              <MCCRow
                result={result.primary_mcc}
                label="Primary"
                primary
                reviewRecommended={
                  result.status === "partial" || result.primary_mcc.confidence < 0.75
                }
                evidenceLinks={evidenceLinksFor(result, result.primary_mcc)}
                onOpenEvidence={openEvidence}
              />
            </div>
          ) : (
            <div className="rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] font-[600] text-[#B91C1C]">
              No primary MCC was returned.
            </div>
          )}

          {saveError && (
            <div className="flex gap-2 rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] font-[600] text-[#B91C1C]">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          {result.saved && (
            <div className="rounded-[10px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] font-[700] text-[#166534]">
              Classification saved.
            </div>
          )}
        </div>
      )}

      <div className="mt-auto flex flex-col gap-2 border-t border-[#E1E3E2] pt-3">
        {result?.primary_mcc && !result.saved && (
          <CustomButton
            title={isSaving ? "Saving..." : "Save Classification"}
            onClick={saveClassification}
            isLoading={isSaving}
            disabled={isSaving || !saveEndpoint}
            icon={<SaveIcon className="h-4 w-4" />}
            showIcon
            textClassName="!text-[0.875rem] font-[700]"
            className="w-full rounded-[8px] !h-[40px] !bg-[#006D37] hover:!bg-[#00552B] hover:!text-white disabled:opacity-50"
          />
        )}
        {isSavedDetailLoading && (
          <div className="rounded-[8px] border border-[#E1E3E2] bg-white py-2 text-center text-[12px] font-[700] text-[#6B7280]">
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
            className="w-full rounded-[8px] !h-[40px] !bg-[#F5A623] hover:!bg-[#D4911A] hover:!text-white disabled:opacity-50"
          />
        )}
        <div className="grid grid-cols-2 gap-2">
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
