"use client";

import { Download, ArrowDown, ArrowUp, Sparkles, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { ImageThumbnail } from "@/components/shared/ImageThumbnail";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { StepIndicator } from "@/components/shared/StepIndicator";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/FormFields";
import { IconButton } from "@/components/ui/IconButton";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Toggle } from "@/components/ui/Toggle";
import { AiPrivacyNote } from "@/features/ai/AiPrivacyNote";
import { suggestDocumentOrder } from "@/features/ai/api";
import {
  WORKFLOW_JOB_STORAGE_KEY,
  analyzeWorkflowDocuments,
  downloadWorkflowResult,
  startWorkflowBuild,
  type WorkflowDocItem,
} from "@/features/workflows/api";
import { useJobProgress } from "@/features/workflows/useJobProgress";
import { extractDocumentText } from "@/lib/extractText";
import {
  fileTypeLabel,
  formatBytes,
  getExtension,
  getOutputFilename,
} from "@/lib/files";
import { useAiStatus } from "@/lib/hooks/useAiStatus";
import { normalizeImageOrientation } from "@/lib/imageOrientation";
import { getTool, type Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useUnsavedChangesGuard } from "@/lib/unsavedChanges";
import type { BlobToolResult } from "@/lib/useToolRun";

const STEPS = [
  { id: "add", label: "Add" },
  { id: "review", label: "Review" },
  { id: "build", label: "Build" },
  { id: "download", label: "Download" },
];

interface StoredJobRef {
  jobId: string;
  outputName: string;
  startedAt: number;
}

interface PlannedDoc extends WorkflowDocItem {
  file?: File;
  included: boolean;
}

function getConversionPlanLabel(filename: string): string {
  const ext = getExtension(filename);
  if (ext === ".pdf") return "Added as-is (PDF)";
  if (ext === ".docx") return "Will be converted from Word to PDF";
  if (ext === ".png" || ext === ".jpg" || ext === ".jpeg") {
    return "Image will be converted to PDF";
  }
  if (ext === ".txt") return "Text file will be formatted into PDF";
  return "Will be converted to PDF";
}

function sanitizeOutputStem(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\.pdf$/i, "")
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return cleaned || "combined-documents";
}

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

function readStoredJob(): StoredJobRef | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(WORKFLOW_JOB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredJobRef>;
    if (
      typeof parsed.jobId === "string" &&
      parsed.jobId &&
      typeof parsed.outputName === "string" &&
      typeof parsed.startedAt === "number"
    ) {
      return parsed as StoredJobRef;
    }
    return null;
  } catch {
    return null;
  }
}

function saveStoredJob(ref: StoredJobRef | null): void {
  if (typeof window === "undefined") return;
  if (!ref) {
    window.sessionStorage.removeItem(WORKFLOW_JOB_STORAGE_KEY);
  } else {
    window.sessionStorage.setItem(WORKFLOW_JOB_STORAGE_KEY, JSON.stringify(ref));
  }
}

export function SmartWorkflowFlow({ tool }: { tool?: Tool }) {
  const resolvedTool = tool ?? getTool("workflows-combine")!;
  const aiStatus = useAiStatus();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  useUnsavedChangesGuard(step === 2);
  const [files, setFiles] = useState<File[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [workflowId, setWorkflowId] = useState<string | null>(null);
  const [originalOrderDocs, setOriginalOrderDocs] = useState<PlannedDoc[]>([]);
  const [plannedDocs, setPlannedDocs] = useState<PlannedDoc[]>([]);
  const [usingAiOrder, setUsingAiOrder] = useState(false);
  const [aiOrdering, setAiOrdering] = useState(false);
  const [aiOrderError, setAiOrderError] = useState<string | null>(null);
  const [outputName, setOutputName] = useState("combined-documents");

  const [activeJob, setActiveJob] = useState<StoredJobRef | null>(null);
  const [resumedBanner, setResumedBanner] = useState(false);
  const [buildStartError, setBuildStartError] = useState<string | null>(null);
  const [startingBuild, setStartingBuild] = useState(false);
  const [downloadResult, setDownloadResult] = useState<BlobToolResult | null>(
    null
  );
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const analyzeAbortRef = useRef<AbortController | null>(null);
  const downloadPromiseRef = useRef<Promise<BlobToolResult> | null>(null);

  const handlePending = useCallback((loaded: File[]) => {
    if (loaded.length > 0) {
      setFiles(loaded);
    }
  }, []);
  usePendingToolFiles(resolvedTool, handlePending);

  // Resume an in-progress job from sessionStorage on mount
  useEffect(() => {
    const stored = readStoredJob();
    if (stored) {
      const id = requestAnimationFrame(() => {
        setActiveJob(stored);
        setOutputName(stored.outputName);
        setResumedBanner(true);
        setStep(3);
      });
      return () => cancelAnimationFrame(id);
    }
  }, []);

  useEffect(() => {
    return () => {
      analyzeAbortRef.current?.abort();
    };
  }, []);

  const jobProgress = useJobProgress(
    step === 3 ? activeJob?.jobId ?? null : null,
    activeJob?.startedAt
  );

  // Move to Step 4 when polling reports "completed" (never download in an effect)
  useEffect(() => {
    if (step === 3 && activeJob && jobProgress.job?.status === "completed") {
      const id = requestAnimationFrame(() => {
        setResumedBanner(false);
        setStep(4);
      });
      return () => cancelAnimationFrame(id);
    }
  }, [activeJob, jobProgress.job?.status, step]);

  // Clear stored job when it fails or expires
  useEffect(() => {
    if (jobProgress.expired || jobProgress.job?.status === "failed") {
      saveStoredJob(null);
    }
  }, [jobProgress.expired, jobProgress.job?.status]);

  const handleAnalyze = async () => {
    if (files.length < 2 || analyzing) return;
    analyzeAbortRef.current?.abort();
    const controller = new AbortController();
    analyzeAbortRef.current = controller;

    setAnalyzing(true);
    setAnalyzeError(null);
    setAiOrderError(null);

    try {
      const normalizedFiles = await Promise.all(
        files.map((f) => normalizeImageOrientation(f))
      );
      if (controller.signal.aborted) return;

      const res = await analyzeWorkflowDocuments(
        normalizedFiles,
        false,
        controller.signal
      );
      if (controller.signal.aborted) return;

      const mapped: PlannedDoc[] = res.documents.map((doc, idx) => ({
        ...doc,
        file: normalizedFiles[idx],
        included: true,
      }));

      setWorkflowId(res.workflow_id);
      setOriginalOrderDocs(mapped);
      setPlannedDocs(mapped);
      setUsingAiOrder(false);
      setStep(2);
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        return;
      }
      setAnalyzeError(
        err instanceof Error ? err.message : "Could not analyze documents."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleMoveDoc = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= plannedDocs.length) return;
    const next = [...plannedDocs];
    [next[index], next[target]] = [next[target], next[index]];
    setPlannedDocs(next);
    setUsingAiOrder(false);
  };

  const handleToggleInclude = (id: string, included: boolean) => {
    setPlannedDocs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, included } : d))
    );
  };

  const handleSuggestOrderWithAi = async () => {
    if (aiOrdering || plannedDocs.length < 2) return;
    setAiOrdering(true);
    setAiOrderError(null);

    try {
      const orderInputs = await Promise.all(
        plannedDocs.map(async (doc) => {
          let snippet = doc.original_filename;
          if (doc.file) {
            try {
              const extracted = await extractDocumentText(doc.file);
              if (extracted.text.trim()) {
                snippet = extracted.text.trim().slice(0, 1500);
              }
            } catch {
              // Fallback to filename
            }
          }
          return {
            id: doc.id,
            filename: doc.original_filename,
            summary_or_snippet: snippet,
          };
        })
      );

      const res = await suggestDocumentOrder(orderInputs);
      const posMap = new Map(
        res.ordered_documents.map((item) => [item.id, item.position])
      );

      const reordered = [...plannedDocs].sort((a, b) => {
        const pa = posMap.get(a.id) ?? 999;
        const pb = posMap.get(b.id) ?? 999;
        return pa - pb;
      });
      setPlannedDocs(reordered);
      setUsingAiOrder(true);
    } catch (err) {
      setAiOrderError(
        err instanceof Error ? err.message : "Could not suggest an order."
      );
    } finally {
      setAiOrdering(false);
    }
  };

  const handleUseOriginalOrder = () => {
    const includeMap = new Map(plannedDocs.map((d) => [d.id, d.included]));
    setPlannedDocs(
      originalOrderDocs.map((d) => ({
        ...d,
        included: includeMap.get(d.id) ?? true,
      }))
    );
    setUsingAiOrder(false);
  };

  const includedDocs = plannedDocs.filter((d) => d.included);

  const handleBuild = async () => {
    if (!workflowId || includedDocs.length < 2 || startingBuild) return;
    setStartingBuild(true);
    setBuildStartError(null);
    setDownloadError(null);

    const safeStem = sanitizeOutputStem(outputName);
    const safeFilename = `${safeStem}.pdf`;

    try {
      const res = await startWorkflowBuild(
        workflowId,
        includedDocs.map((d) => d.id),
        safeFilename
      );
      const ref: StoredJobRef = {
        jobId: res.job_id,
        outputName: safeStem,
        startedAt: Date.now(),
      };
      downloadPromiseRef.current = null;
      saveStoredJob(ref);
      setActiveJob(ref);
      setResumedBanner(false);
      setStep(3);
    } catch (err) {
      setBuildStartError(
        err instanceof Error ? err.message : "Could not start workflow job."
      );
    } finally {
      setStartingBuild(false);
    }
  };

  const handleStopWatching = () => {
    saveStoredJob(null);
    setActiveJob(null);
    setResumedBanner(false);
    setDownloadError(null);
    setStep(workflowId ? 2 : 1);
  };

  const handleResetAll = () => {
    analyzeAbortRef.current?.abort();
    saveStoredJob(null);
    downloadPromiseRef.current = null;
    setFiles([]);
    setWorkflowId(null);
    setOriginalOrderDocs([]);
    setPlannedDocs([]);
    setUsingAiOrder(false);
    setAnalyzeError(null);
    setAiOrderError(null);
    setBuildStartError(null);
    setActiveJob(null);
    setResumedBanner(false);
    setDownloadResult(null);
    setDownloading(false);
    setDownloadError(null);
    setOutputName("combined-documents");
    setStep(1);
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const resolvedDownloadName = getOutputFilename(
    [new File([], `${sanitizeOutputStem(outputName)}.pdf`)],
    resolvedTool,
    downloadResult?.filename ?? `${sanitizeOutputStem(outputName)}.pdf`,
    "pdf"
  );

  const handleDownloadPdf = async () => {
    if (downloadResult) {
      triggerBlobDownload(downloadResult.blob, resolvedDownloadName);
      return;
    }
    if (!activeJob || downloading) return;
    setDownloading(true);
    setDownloadError(null);

    try {
      if (!downloadPromiseRef.current) {
        const fallbackName = `${sanitizeOutputStem(activeJob.outputName)}.pdf`;
        downloadPromiseRef.current = downloadWorkflowResult(
          activeJob.jobId,
          fallbackName
        );
      }
      const res = await downloadPromiseRef.current;
      saveStoredJob(null);
      setActiveJob(null);
      setDownloadResult(res);
      triggerBlobDownload(
        res.blob,
        getOutputFilename(
          [new File([], `${sanitizeOutputStem(outputName)}.pdf`)],
          resolvedTool,
          res.filename,
          "pdf"
        )
      );
    } catch {
      downloadPromiseRef.current = null;
      saveStoredJob(null);
      setDownloadError(
        "We couldn't get the file. It may have expired. Please build again."
      );
    } finally {
      setDownloading(false);
    }
  };

  const canUseAiOrder =
    aiStatus.available && !aiStatus.quotaExhausted && !aiStatus.loading;

  return (
    <div className="mx-auto w-full max-w-[840px] space-y-6">
      <StepIndicator steps={STEPS} currentStep={step} />

      {/* Step 1: Add documents */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
            <FileDropzone
              value={files}
              onChange={(next) => {
                setFiles(next);
                setAnalyzeError(null);
              }}
              accept={resolvedTool.accepts}
              multiple
              minFiles={2}
              label="Add documents to combine"
              helperText="PDF, Word (.docx), PNG, JPG, or TXT files (at least 2 files)."
            />

            {files.length > 0 && (
              <ul className="space-y-2 pt-2 border-t border-border">
                {files.map((f, idx) => {
                  const ext = getExtension(f.name);
                  const isImage =
                    ext === ".png" || ext === ".jpg" || ext === ".jpeg";
                  return (
                    <li
                      key={`${f.name}-${f.size}-${f.lastModified}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-sm border border-border bg-surface-2 px-3 py-2"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isImage ? (
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-sm">
                            <ImageThumbnail file={f} alt={f.name} />
                          </div>
                        ) : (
                          <Badge variant="workflows">
                            {fileTypeLabel(f.name, f.type)}
                          </Badge>
                        )}
                        <div className="min-w-0">
                          <p
                            className="text-xs font-semibold text-text truncate"
                            title={f.name}
                          >
                            {f.name}
                          </p>
                          <p className="text-[11px] text-muted">
                            {formatBytes(f.size)}
                          </p>
                        </div>
                      </div>
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={`Remove ${f.name}`}
                        disabled={analyzing}
                        onClick={() =>
                          setFiles(files.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-4 w-4 text-danger" />
                      </IconButton>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {analyzing && (
            <div className="rounded-card border border-border bg-surface p-4 shadow-card">
              <ProgressBar label="Looking at your documents…" />
            </div>
          )}

          {analyzeError && (
            <StatusBanner variant="danger" message={analyzeError} />
          )}

          <Button
            variant="primary"
            size="lg"
            fullWidth
            disabled={files.length < 2 || analyzing}
            loading={analyzing}
            onClick={() => void handleAnalyze()}
          >
            {files.length < 2
              ? "Add at least 2 documents"
              : "Analyze documents"}
          </Button>
        </div>
      )}

      {/* Step 2: Review the plan */}
      {step === 2 && (
        <div className="space-y-5">
          <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h2 className="text-sm font-bold text-text">
                  Review your bundle plan
                </h2>
                <p className="text-xs text-muted">
                  {includedDocs.length}{" "}
                  {includedDocs.length === 1 ? "document" : "documents"} &rarr; 1
                  PDF
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {usingAiOrder && (
                  <>
                    <Badge variant="ai">Using suggested order</Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={handleUseOriginalOrder}
                    >
                      Use my original order
                    </Button>
                  </>
                )}
                {canUseAiOrder && (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={aiOrdering}
                    onClick={() => void handleSuggestOrderWithAi()}
                    leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                  >
                    Suggest an order with AI
                  </Button>
                )}
              </div>
            </div>

            {aiOrderError && (
              <StatusBanner variant="warning" message={aiOrderError} />
            )}

            {canUseAiOrder && <AiPrivacyNote />}

            <ul className="space-y-2.5">
              {plannedDocs.map((doc, idx) => (
                <li
                  key={doc.id}
                  className={`rounded-sm border border-border p-3 transition-opacity ${
                    doc.included ? "bg-surface-2" : "bg-surface opacity-60"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-primary">
                          {idx + 1}.
                        </span>
                        <p
                          className="text-sm font-semibold text-text truncate"
                          title={doc.original_filename}
                        >
                          {doc.original_filename}
                        </p>
                        <Badge variant="workflows">
                          {fileTypeLabel(doc.original_filename)}
                        </Badge>
                        {doc.category && doc.category !== "Document" && (
                          <Badge variant="neutral">{doc.category}</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted">
                        {getConversionPlanLabel(doc.original_filename)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={`Move ${doc.original_filename} earlier`}
                        disabled={idx === 0 || startingBuild}
                        onClick={() => handleMoveDoc(idx, -1)}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </IconButton>
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={`Move ${doc.original_filename} later`}
                        disabled={
                          idx === plannedDocs.length - 1 || startingBuild
                        }
                        onClick={() => handleMoveDoc(idx, 1)}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </IconButton>
                      <Toggle
                        checked={doc.included}
                        onChange={(val) => handleToggleInclude(doc.id, val)}
                        label={doc.included ? "Included" : "Excluded"}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {includedDocs.length < 2 && (
              <StatusBanner
                variant="warning"
                message="Include at least 2 documents to build a combined PDF."
              />
            )}
          </div>

          <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-1.5">
            <Label htmlFor="workflow-output-name">Output PDF filename</Label>
            <Input
              id="workflow-output-name"
              value={outputName}
              onChange={(e) => setOutputName(e.target.value)}
              placeholder="combined-documents"
            />
          </div>

          {buildStartError && (
            <StatusBanner variant="danger" message={buildStartError} />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="secondary" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button
              variant="primary"
              size="lg"
              disabled={includedDocs.length < 2 || startingBuild}
              loading={startingBuild}
              onClick={() => void handleBuild()}
            >
              Build PDF
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Build progress */}
      {step === 3 && (
        <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
          {resumedBanner && (
            <StatusBanner
              variant="info"
              title="Your combined PDF is still being built"
              message="Resuming progress for your active workflow job."
            />
          )}

          <div className="space-y-2">
            <ProgressBar
              value={
                jobProgress.job && jobProgress.job.progress > 0
                  ? jobProgress.job.progress
                  : undefined
              }
              label={`Building ${sanitizeOutputStem(outputName)}.pdf… (${formatElapsed(
                jobProgress.elapsedSeconds
              )})`}
            />
            <p className="text-xs text-muted">
              You can leave this page; we&apos;ll keep your job. Come back to
              Smart Workflows to pick it up. Your job is kept for about 15
              minutes.
            </p>
          </div>

          {(jobProgress.error || downloadError) && (
            <div className="space-y-3">
              <StatusBanner
                variant="danger"
                message={downloadError ?? jobProgress.error ?? "Job failed."}
              />
              <div className="flex flex-wrap gap-2">
                {jobProgress.timedOut && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={jobProgress.keepWaiting}
                  >
                    Keep waiting
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    saveStoredJob(null);
                    setActiveJob(null);
                    setStep(workflowId ? 2 : 1);
                  }}
                >
                  Back to review
                </Button>
                {workflowId && includedDocs.length >= 2 && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void handleBuild()}
                  >
                    Try again
                  </Button>
                )}
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted">
              Stops watching here without cancelling the server job.
            </p>
            <Button variant="secondary" size="sm" onClick={handleStopWatching}>
              Stop watching
            </Button>
          </div>
        </div>
      )}

      {/* Step 4: Download */}
      {step === 4 && downloadResult && (
        <ResultPanel
          title="Your combined PDF is ready"
          blob={downloadResult.blob}
          filename={resolvedDownloadName}
          onStartOver={handleResetAll}
        />
      )}

      {step === 4 && !downloadResult && (
        <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold tracking-tight text-text">
              Your combined PDF is ready
            </h2>
            <p className="text-xs text-muted">
              {resolvedDownloadName} · Your job is kept for about 15 minutes.
            </p>
          </div>

          {downloadError ? (
            <div className="space-y-3">
              <StatusBanner variant="danger" message={downloadError} />
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setDownloadError(null);
                    setActiveJob(null);
                    setStep(workflowId ? 2 : 1);
                  }}
                >
                  Back to review
                </Button>
                <Button variant="ghost" size="sm" onClick={handleResetAll}>
                  Combine more documents
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                size="lg"
                loading={downloading}
                disabled={downloading}
                leftIcon={<Download className="h-4 w-4" />}
                onClick={() => void handleDownloadPdf()}
              >
                Download PDF
              </Button>
              <Button variant="ghost" size="sm" onClick={handleResetAll}>
                Combine more documents
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
