"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { Button } from "@/components/ui/Button";
import { Disclosure } from "@/components/ui/Disclosure";
import { Spinner } from "@/components/ui/Feedback";
import {
  FieldError,
  HelperText,
  Label,
  Textarea,
} from "@/components/ui/FormFields";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Tabs } from "@/components/ui/Tabs";
import { LanguageSelect } from "@/features/ocr/LanguageSelect";
import {
  EncryptedPdfError,
  extractDocumentText,
  needsServerExtraction,
  type TextExtractionSource,
} from "@/lib/extractText";
import type { FileAcceptSpec } from "@/lib/files";

export const AI_MAX_TEXT_CHARS = 100_000;
export const AI_ANALYZE_CHARS = 12_000;

export interface AiDocumentState {
  tab: "upload" | "paste";
  file: File | null;
  text: string;
  extracting: boolean;
  extractionMeta: {
    source: TextExtractionSource;
    pageCount?: number;
    confidence?: number;
    needsOcr?: boolean;
    warnings: string[];
  } | null;
  extractError: string | null;
  isEncryptedPdf: boolean;
}

export function createEmptyAiDocumentState(): AiDocumentState {
  return {
    tab: "upload",
    file: null,
    text: "",
    extracting: false,
    extractionMeta: null,
    extractError: null,
    isEncryptedPdf: false,
  };
}

export function isAiDocumentReady(doc: AiDocumentState): boolean {
  const trimmed = doc.text.trim();
  return (
    !doc.extracting &&
    !doc.extractError &&
    !doc.isEncryptedPdf &&
    trimmed.length > 0 &&
    doc.text.length <= AI_MAX_TEXT_CHARS
  );
}

function sourceLabel(
  source: TextExtractionSource,
  confidence?: number
): string {
  switch (source) {
    case "local-pdf":
      return "read from PDF";
    case "local-txt":
      return "read from text file";
    case "docx-convert":
      return "read from Word document";
    case "ocr":
      return confidence !== undefined
        ? `read with OCR · confidence ${Math.round(confidence)}%`
        : "read with OCR";
  }
}

export interface AiTextOrFileInputProps {
  idPrefix: string;
  label?: string;
  state: AiDocumentState;
  onChange: (updater: (prev: AiDocumentState) => AiDocumentState) => void;
  accepts: FileAcceptSpec;
  placeholder?: string;
  preloadFile?: File | null;
}

export function AiTextOrFileInput({
  idPrefix,
  label = "Document text",
  state,
  onChange,
  accepts,
  placeholder = "Paste your document text here...",
  preloadFile,
}: AiTextOrFileInputProps) {
  const [ocrLanguage, setOcrLanguage] = useState("eng");
  const abortRef = useRef<AbortController | null>(null);
  const preloadedRef = useRef<File | null>(null);

  const runExtraction = useCallback(
    async (file: File, forceOcr = false, language = "eng") => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      onChange((prev) => ({
        ...prev,
        tab: "upload",
        file,
        extracting: true,
        extractError: null,
        isEncryptedPdf: false,
        extractionMeta: null,
        text: forceOcr ? prev.text : "",
      }));

      try {
        const res = await extractDocumentText(file, {
          signal: controller.signal,
          forceOcr,
          language,
          preprocess: true,
        });
        if (controller.signal.aborted) return;

        onChange((prev) => ({
          ...prev,
          file,
          text: res.text,
          extracting: false,
          extractError: null,
          isEncryptedPdf: false,
          extractionMeta: {
            source: res.source,
            pageCount: res.pageCount,
            confidence: res.confidence,
            needsOcr: res.needsOcr,
            warnings: res.warnings,
          },
        }));
      } catch (err) {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          onChange((prev) => ({
            ...prev,
            extracting: false,
          }));
          return;
        }
        const isEncrypted = err instanceof EncryptedPdfError;
        onChange((prev) => ({
          ...prev,
          extracting: false,
          isEncryptedPdf: isEncrypted,
          extractError:
            err instanceof Error
              ? err.message
              : "Could not read text from this document.",
        }));
      }
    },
    [onChange]
  );

  useEffect(() => {
    if (preloadFile && preloadFile !== preloadedRef.current) {
      preloadedRef.current = preloadFile;
      if (needsServerExtraction(preloadFile)) {
        const id = requestAnimationFrame(() => {
          onChange((prev) => ({
            ...prev,
            tab: "upload",
            file: preloadFile,
            text: "",
            extracting: false,
            extractionMeta: null,
            extractError: null,
            isEncryptedPdf: false,
          }));
        });
        return () => cancelAnimationFrame(id);
      }
      void runExtraction(preloadFile);
    }
  }, [onChange, preloadFile, runExtraction]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleCancelExtraction = () => {
    abortRef.current?.abort();
    onChange((prev) => ({
      ...prev,
      extracting: false,
    }));
  };

  const handleFilesSelected = (files: File[]) => {
    const picked = files[0] ?? null;
    if (!picked) {
      abortRef.current?.abort();
      onChange((prev) => ({
        ...prev,
        file: null,
        text: "",
        extracting: false,
        extractionMeta: null,
        extractError: null,
        isEncryptedPdf: false,
      }));
      return;
    }
    if (needsServerExtraction(picked)) {
      abortRef.current?.abort();
      onChange((prev) => ({
        ...prev,
        tab: "upload",
        file: picked,
        text: "",
        extracting: false,
        extractionMeta: null,
        extractError: null,
        isEncryptedPdf: false,
      }));
      return;
    }
    void runExtraction(picked);
  };

  const tooLong = state.text.length > AI_MAX_TEXT_CHARS;
  const overAnalyzeLimit =
    state.text.length > AI_ANALYZE_CHARS && !tooLong;
  const emptyAfterExtract =
    state.tab === "upload" &&
    state.file !== null &&
    !state.extracting &&
    !state.extractError &&
    !state.isEncryptedPdf &&
    !state.extractionMeta?.needsOcr &&
    state.text.trim().length === 0;

  const summaryParts: string[] = [];
  if (state.extractionMeta?.pageCount) {
    summaryParts.push(
      `${state.extractionMeta.pageCount} ${
        state.extractionMeta.pageCount === 1 ? "page" : "pages"
      }`
    );
  }
  summaryParts.push(`${state.text.length.toLocaleString()} characters`);
  if (state.extractionMeta) {
    summaryParts.push(
      sourceLabel(
        state.extractionMeta.source,
        state.extractionMeta.confidence
      )
    );
  }

  return (
    <div className="space-y-4">
      <Tabs
        activeId={state.tab}
        onChange={(nextTab) =>
          onChange((prev) => ({
            ...prev,
            tab: nextTab as "upload" | "paste",
          }))
        }
        ariaLabel="Document input mode"
        items={[
          {
            id: "upload",
            label: "Upload document",
            content: (
              <div className="space-y-3">
                <FileDropzone
                  value={state.file ? [state.file] : []}
                  onChange={handleFilesSelected}
                  accept={accepts}
                  multiple={false}
                  label="Drop your document here"
                  helperText="PDF, DOCX, TXT, PNG, JPG, or TIFF. PDFs and TXT files are read locally in your browser."
                />

                {state.extracting && (
                  <div className="flex items-center justify-between gap-3 rounded-sm border border-border bg-surface-2 px-3 py-2.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-text">
                      <Spinner size="sm" />
                      <span>Reading your document…</span>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleCancelExtraction}
                    >
                      Cancel
                    </Button>
                  </div>
                )}

                {state.isEncryptedPdf && (
                  <div className="space-y-2">
                    <StatusBanner
                      variant="danger"
                      message={
                        state.extractError ??
                        "This PDF is password-protected. Unlock it first with Unlock PDF."
                      }
                    />
                    <Link
                      href="/pdf/unlock"
                      className="inline-block text-xs font-semibold text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas rounded-sm"
                    >
                      Open Unlock PDF
                    </Link>
                  </div>
                )}

                {state.extractError && !state.isEncryptedPdf && (
                  <StatusBanner variant="danger" message={state.extractError} />
                )}

                {state.extractionMeta && !state.extracting && (
                  <p className="text-xs text-muted">
                    {summaryParts.join(" · ")}
                  </p>
                )}

                {state.file &&
                  !state.extracting &&
                  !state.extractionMeta &&
                  !state.extractError &&
                  !state.isEncryptedPdf &&
                  needsServerExtraction(state.file) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-surface-2 px-3 py-2.5">
                      <p className="text-xs text-muted">
                        Ready to read text from this file on the server.
                      </p>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          state.file && void runExtraction(state.file)
                        }
                      >
                        Read this document
                      </Button>
                    </div>
                  )}

                {state.extractionMeta?.needsOcr &&
                  state.file &&
                  !state.extracting && (
                    <div className="space-y-3 rounded-sm border border-border bg-surface-2 p-3">
                      {state.text.length === 0 && (
                        <StatusBanner
                          variant="info"
                          message="This looks like a scanned PDF. Read it with OCR?"
                        />
                      )}
                      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                        <div className="flex-1">
                          <LanguageSelect
                            value={ocrLanguage}
                            onChange={setOcrLanguage}
                          />
                        </div>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            state.file &&
                            void runExtraction(state.file, true, ocrLanguage)
                          }
                        >
                          Read with OCR
                        </Button>
                      </div>
                    </div>
                  )}

                <p className="text-xs text-muted">
                  Larger files and longer documents take more time to read.
                </p>

                {state.extractionMeta?.confidence !== undefined &&
                  state.extractionMeta.confidence < 70 && (
                    <StatusBanner
                      variant="warning"
                      message="Some text may have been read incorrectly, so AI results may be less accurate."
                    />
                  )}

                {state.extractionMeta?.warnings.map((warn, idx) => (
                  <StatusBanner key={idx} variant="warning" message={warn} />
                ))}

                {state.file &&
                  !state.extracting &&
                  !state.extractError &&
                  !state.isEncryptedPdf &&
                  state.text.length > 0 && (
                    <Disclosure title="Text that will be sent">
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor={`${idPrefix}-extracted-text`}>
                            Extracted text (editable)
                          </Label>
                          <span className="text-xs text-muted">
                            {state.text.length.toLocaleString()} /{" "}
                            {AI_MAX_TEXT_CHARS.toLocaleString()} chars
                          </span>
                        </div>
                        <Textarea
                          id={`${idPrefix}-extracted-text`}
                          rows={6}
                          value={state.text}
                          onChange={(e) =>
                            onChange((prev) => ({
                              ...prev,
                              text: e.target.value,
                            }))
                          }
                        />
                        <HelperText>
                          Review or remove sensitive details before sending to
                          the AI.
                        </HelperText>
                      </div>
                    </Disclosure>
                  )}
              </div>
            ),
          },
          {
            id: "paste",
            label: "Paste text",
            content: (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor={`${idPrefix}-paste-text`}>{label}</Label>
                  <span className="text-xs text-muted">
                    {state.text.length.toLocaleString()} /{" "}
                    {AI_MAX_TEXT_CHARS.toLocaleString()} chars
                  </span>
                </div>
                <Textarea
                  id={`${idPrefix}-paste-text`}
                  rows={6}
                  value={state.text}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      text: e.target.value,
                    }))
                  }
                  placeholder={placeholder}
                  aria-describedby={`${idPrefix}-paste-helper`}
                />
                <HelperText id={`${idPrefix}-paste-helper`}>
                  Paste text directly if you prefer not to upload a file.
                </HelperText>
              </div>
            ),
          },
        ]}
      />

      {overAnalyzeLimit && (
        <StatusBanner
          variant="info"
          message="This document is long. Only the first ~12,000 characters will be analyzed."
        />
      )}

      {tooLong && (
        <FieldError>
          This document is too long (max 100,000 characters). Try a shorter
          section.
        </FieldError>
      )}

      {emptyAfterExtract && (
        <FieldError>We couldn&apos;t find any text in this document.</FieldError>
      )}
    </div>
  );
}
