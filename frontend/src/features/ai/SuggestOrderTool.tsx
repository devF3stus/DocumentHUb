"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { ToolPage } from "@/components/shared/ToolPage";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Feedback";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { AiDisclaimer } from "@/features/ai/AiDisclaimer";
import { AiPrivacyNote } from "@/features/ai/AiPrivacyNote";
import { AiToolGate } from "@/features/ai/AiToolGate";
import {
  suggestDocumentOrder,
  type OrderSuggestionResult,
} from "@/features/ai/api";
import {
  extractDocumentText,
  needsServerExtraction,
} from "@/lib/extractText";
import { getExtension } from "@/lib/files";
import { usePendingFiles } from "@/lib/pendingFiles";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

type EntryStatus =
  | "queued"
  | "needs-read"
  | "reading"
  | "ready"
  | "needs-ocr"
  | "error";

interface OrderEntry {
  id: string;
  file: File;
  status: EntryStatus;
  snippet: string;
  error?: string;
}

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".tiff", ".tif"]);
const MAX_SNIPPET_CHARS = 1500;
const MAX_CONCURRENT_EXTRACTIONS = 2;

function fileKey(file: File): string {
  return `${file.name}-${file.size}-${file.lastModified}`;
}

export function SuggestOrderTool({ tool }: { tool: Tool }) {
  const router = useRouter();
  const { setPendingFiles } = usePendingFiles();
  const [entries, setEntries] = useState<OrderEntry[]>([]);
  const activeControllersRef = useRef<Map<string, AbortController>>(new Map());
  const activeCountRef = useRef(0);
  const queueRef = useRef<Array<{ id: string; file: File; forceOcr: boolean }>>(
    []
  );

  const { status, progress, result, error, run, reset } =
    useToolRun<OrderSuggestionResult>();

  const processNextRef = useRef<() => void>(() => {});

  const startSingleExtraction = useCallback(
    (id: string, file: File, forceOcr = false) => {
      activeCountRef.current += 1;
      const controller = new AbortController();
      activeControllersRef.current.set(id, controller);

      setEntries((prev) =>
        prev.map((e) =>
          e.id === id ? { ...e, status: "reading", error: undefined } : e
        )
      );

      void extractDocumentText(file, {
        signal: controller.signal,
        forceOcr,
        language: "eng",
        preprocess: true,
      })
        .then((res) => {
          if (controller.signal.aborted) return;
          if (res.needsOcr) {
            setEntries((prev) =>
              prev.map((e) =>
                e.id === id
                  ? {
                      ...e,
                      status: "needs-ocr",
                      snippet: res.text.trim().slice(0, MAX_SNIPPET_CHARS),
                    }
                  : e
              )
            );
            return;
          }
          const snippet = res.text.trim().slice(0, MAX_SNIPPET_CHARS);
          if (!snippet) {
            setEntries((prev) =>
              prev.map((e) =>
                e.id === id
                  ? {
                      ...e,
                      status: "error",
                      error: "No text found in this document.",
                    }
                  : e
              )
            );
            return;
          }
          setEntries((prev) =>
            prev.map((e) =>
              e.id === id ? { ...e, status: "ready", snippet } : e
            )
          );
        })
        .catch((err) => {
          if (
            controller.signal.aborted ||
            (err instanceof DOMException && err.name === "AbortError")
          ) {
            return;
          }
          setEntries((prev) =>
            prev.map((e) =>
              e.id === id
                ? {
                    ...e,
                    status: "error",
                    error:
                      err instanceof Error
                        ? err.message
                        : "Could not read document.",
                  }
                : e
            )
          );
        })
        .finally(() => {
          activeControllersRef.current.delete(id);
          activeCountRef.current = Math.max(0, activeCountRef.current - 1);
          processNextRef.current();
        });
    },
    []
  );

  const processNext = useCallback(() => {
    while (
      activeCountRef.current < MAX_CONCURRENT_EXTRACTIONS &&
      queueRef.current.length > 0
    ) {
      const next = queueRef.current.shift();
      if (next) {
        startSingleExtraction(next.id, next.file, next.forceOcr);
      }
    }
  }, [startSingleExtraction]);

  useEffect(() => {
    processNextRef.current = processNext;
  }, [processNext]);

  const enqueueExtraction = useCallback(
    (id: string, file: File, forceOcr = false) => {
      queueRef.current.push({ id, file, forceOcr });
      processNext();
    },
    [processNext]
  );

  useEffect(() => {
    const controllers = activeControllersRef.current;
    return () => {
      queueRef.current = [];
      controllers.forEach((ctrl) => ctrl.abort());
      controllers.clear();
    };
  }, []);

  const handleFilesChange = useCallback(
    (nextFiles: File[]) => {
      if (result) reset();

      setEntries((prev) => {
        const prevMap = new Map(prev.map((e) => [fileKey(e.file), e]));
        const nextKeys = new Set(nextFiles.map(fileKey));

        // Cancel removed files
        for (const existing of prev) {
          if (!nextKeys.has(fileKey(existing.file))) {
            activeControllersRef.current.get(existing.id)?.abort();
            queueRef.current = queueRef.current.filter(
              (q) => q.id !== existing.id
            );
          }
        }

        const updated: OrderEntry[] = nextFiles.map((f, index) => {
          const existing = prevMap.get(fileKey(f));
          if (existing) return existing;
          const id = `doc-${index + 1}-${fileKey(f)}`;
          return {
            id,
            file: f,
            status: needsServerExtraction(f) ? "needs-read" : "queued",
            snippet: "",
          };
        });

        updated.forEach((entry) => {
          if (
            entry.status === "queued" &&
            !activeControllersRef.current.has(entry.id) &&
            !queueRef.current.some((q) => q.id === entry.id)
          ) {
            queueRef.current.push({
              id: entry.id,
              file: entry.file,
              forceOcr: false,
            });
          }
        });

        return updated;
      });

      requestAnimationFrame(() => {
        processNext();
      });
    },
    [processNext, reset, result]
  );

  usePendingToolFiles(tool, handleFilesChange);

  const handleRun = () => {
    const docs = entries.map((e) => ({
      id: e.id,
      filename: e.file.name,
      summary_or_snippet: e.snippet || e.file.name,
    }));
    void run(({ signal }) => suggestDocumentOrder(docs, signal));
  };

  const handleStartOver = () => {
    queueRef.current = [];
    activeControllersRef.current.forEach((ctrl) => ctrl.abort());
    activeControllersRef.current.clear();
    setEntries([]);
    reset();
  };

  const orderedFiles: File[] = result
    ? result.ordered_documents
        .slice()
        .sort((a, b) => a.position - b.position)
        .map((item) => entries.find((e) => e.id === item.id)?.file)
        .filter((f): f is File => Boolean(f))
    : [];

  const allExts = entries.map((e) => getExtension(e.file.name));
  const allPdf = entries.length >= 2 && allExts.every((ext) => ext === ".pdf");
  const allDocx =
    entries.length >= 2 && allExts.every((ext) => ext === ".docx");
  const allImages =
    entries.length >= 2 && allExts.every((ext) => IMAGE_EXTS.has(ext));

  const navigateWithOrderedFiles = (route: string) => {
    const filesToSend =
      orderedFiles.length >= 2 ? orderedFiles : entries.map((e) => e.file);
    setPendingFiles(filesToSend);
    router.push(route);
  };

  const validCount = entries.length >= 2 && entries.length <= 20;
  const allReady = validCount && entries.every((e) => e.status === "ready");
  const isReadingAny = entries.some(
    (e) => e.status === "reading" || e.status === "queued"
  );

  return (
    <AiToolGate
      alternativeHint="You can still merge and reorder PDFs manually."
      alternativeHref="/pdf/merge"
      alternativeLabel="Open Merge PDFs"
    >
      <ToolPage
        tool={tool}
        status={status}
        error={error}
        progress={progress}
        busyLabel="Thinking about your document… this can take up to a minute."
        onCancel={reset}
        dropzone={
          <div className="space-y-4">
            <FileDropzone
              value={entries.map((e) => e.file)}
              onChange={handleFilesChange}
              accept={tool.accepts}
              multiple
              minFiles={2}
              maxFiles={20}
              label="Add 2 to 20 documents to order"
              helperText="PDF, DOCX, TXT, PNG, JPG, or TIFF (up to 20 files). Text is read automatically."
            />

            {entries.length > 0 && (
              <ul className="space-y-2 pt-2 border-t border-border">
                {entries.map((entry, idx) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-surface-2 px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-semibold text-text truncate">
                        {idx + 1}. {entry.file.name}
                      </p>
                      {entry.error && (
                        <p className="text-xs text-danger">{entry.error}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {(entry.status === "queued" ||
                        entry.status === "reading") && (
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                          <Spinner size="sm" />
                          Reading
                        </span>
                      )}
                      {entry.status === "needs-read" && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            enqueueExtraction(entry.id, entry.file, false)
                          }
                        >
                          Read this document
                        </Button>
                      )}
                      {entry.status === "ready" && (
                        <Badge variant="success">Ready</Badge>
                      )}
                      {entry.status === "needs-ocr" && (
                        <>
                          <Badge variant="warning">Needs OCR</Badge>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              enqueueExtraction(entry.id, entry.file, true)
                            }
                          >
                            Read with OCR
                          </Button>
                        </>
                      )}
                      {entry.status === "error" && (
                        <Badge variant="danger">Error</Badge>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        }
        options={
          <div className="space-y-2">
            <AiPrivacyNote />
            {!validCount && (
              <p className="text-xs text-muted">
                Add at least 2 documents (up to 20) to get an order suggestion.
              </p>
            )}
            {validCount && isReadingAny && (
              <p className="text-xs text-muted">
                Reading your documents… up to 2 files at a time.
              </p>
            )}
            {validCount && !isReadingAny && !allReady && (
              <p className="text-xs text-muted">
                Resolve any files marked Needs OCR or Error before continuing.
              </p>
            )}
          </div>
        }
        primaryAction={{
          label: "Suggest order",
          onClick: handleRun,
          disabled: !allReady,
        }}
        result={
          result && (
            <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-bold tracking-tight text-text">
                  Suggested order
                </h2>
                {result.rationale && (
                  <p className="text-xs text-muted leading-relaxed">
                    {result.rationale}
                  </p>
                )}
              </div>

              <ol className="space-y-2">
                {result.ordered_documents
                  .slice()
                  .sort((a, b) => a.position - b.position)
                  .map((item, idx) => (
                    <li
                      key={item.id}
                      className="flex items-start gap-3 rounded-sm border border-border bg-surface-2 p-3"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-sm font-semibold text-text truncate">
                          {item.filename}
                        </p>
                        {item.reason && (
                          <p className="text-xs text-muted">{item.reason}</p>
                        )}
                      </div>
                    </li>
                  ))}
              </ol>

              {allPdf && (
                <Button
                  variant="primary"
                  fullWidth
                  onClick={() => navigateWithOrderedFiles("/pdf/merge")}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Merge in this order
                </Button>
              )}

              {allDocx && (
                <Button
                  variant="primary"
                  fullWidth
                  onClick={() => navigateWithOrderedFiles("/convert/merge-docx")}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Merge in this order
                </Button>
              )}

              {allImages && (
                <Button
                  variant="primary"
                  fullWidth
                  onClick={() =>
                    navigateWithOrderedFiles("/convert/images-to-pdf")
                  }
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Make a PDF in this order
                </Button>
              )}

              {!allPdf && !allDocx && !allImages && (
                <div className="space-y-2">
                  <StatusBanner
                    variant="info"
                    message="These files are mixed types. Use Smart Workflows to convert and combine them into one PDF."
                  />
                  <Button variant="secondary" size="sm" href="/workflows">
                    Open Smart Workflows
                  </Button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
                <AiDisclaimer modelUsed={result.model_used} />
                <Button variant="ghost" size="sm" onClick={handleStartOver}>
                  Start over
                </Button>
              </div>
            </div>
          )
        }
      />
    </AiToolGate>
  );
}
