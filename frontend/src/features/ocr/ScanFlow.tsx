"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { StepIndicator } from "@/components/shared/StepIndicator";
import { HUB_TINT_CLASSES, ToolIcon } from "@/components/shared/ToolIcon";
import {
  ScanAddStep,
  createScanPageItem,
  type ScanPageItem,
} from "@/features/ocr/ScanAddStep";
import { ScanExportStep } from "@/features/ocr/ScanExportStep";
import {
  ScanReviewStep,
  type ReviewPageItem,
} from "@/features/ocr/ScanReviewStep";
import { extractOcrText } from "@/features/ocr/api";
import { MAX_SCAN_PAGES, isPdfFile } from "@/features/ocr/imageUtils";
import { normalizeImageOrientation } from "@/lib/imageOrientation";
import { getHub, type Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";

const STEPS = [
  { id: "add", label: "Add pages" },
  { id: "review", label: "Review" },
  { id: "export", label: "Export" },
];

const MAX_CONCURRENT_OCR = 2;

export function ScanFlow({ tool }: { tool: Tool }) {
  const hub = getHub(tool.hub);
  const tint = HUB_TINT_CLASSES[tool.hub];

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [pages, setPages] = useState<ScanPageItem[]>([]);
  const [pdfReviewPages, setPdfReviewPages] = useState<ReviewPageItem[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [language, setLanguage] = useState("eng");
  const [preprocess, setPreprocess] = useState(true);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const [isReading, setIsReading] = useState(false);
  const [readingProgressText, setReadingProgressText] = useState("");
  const [readingPercent, setReadingPercent] = useState<number | undefined>(
    undefined
  );
  const [extractError, setExtractError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const handlePending = useCallback((loaded: File[]) => {
    if (loaded.length === 0) return;
    const firstPdf = loaded.find(isPdfFile);
    if (firstPdf) {
      setPages([createScanPageItem(firstPdf)]);
      return;
    }
    const imgs = loaded.filter((f) => !isPdfFile(f)).slice(0, MAX_SCAN_PAGES);
    void Promise.all(imgs.map((img) => normalizeImageOrientation(img))).then(
      (normalized) => {
        setPages(normalized.map(createScanPageItem));
      }
    );
  }, []);
  usePendingToolFiles(tool, handlePending);

  useEffect(() => {
    const coarse =
      typeof window !== "undefined" &&
      (window.matchMedia("(pointer: coarse)").matches ||
        navigator.maxTouchPoints > 0);
    const id = requestAnimationFrame(() => setIsTouchDevice(coarse));
    return () => cancelAnimationFrame(id);
  }, []);

  const isSinglePdf = pages.length === 1 && isPdfFile(pages[0].file);

  const reviewPages: ReviewPageItem[] = useMemo(() => {
    if (isSinglePdf) return pdfReviewPages;
    return pages
      .filter((p) => p.readStatus === "done")
      .map((p, idx) => ({
        pageId: p.pageId,
        label: `Page ${idx + 1}`,
        file: p.file,
        text: p.text,
        originalText: p.originalText,
        confidence: p.confidence,
        edited: p.edited,
      }));
  }, [isSinglePdf, pages, pdfReviewPages]);

  const anyEdited = useMemo(
    () => reviewPages.some((p) => p.edited),
    [reviewPages]
  );

  // Warn before closing/reloading if user has unsaved text edits
  useEffect(() => {
    if (!anyEdited) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [anyEdited]);

  // Clear state & abort any in-flight OCR on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      setPages([]);
      setPdfReviewPages([]);
    };
  }, []);

  const handlePagesChange = (next: ScanPageItem[]) => {
    setPages(next);
    setPdfReviewPages([]);
    setExtractError(null);
  };

  const handleCancelRead = () => {
    abortRef.current?.abort();
    setIsReading(false);
    setReadingProgressText("");
    setReadingPercent(undefined);
  };

  const handleExtract = async () => {
    if (pages.length === 0 || isReading) return;
    setExtractError(null);

    if (isSinglePdf) {
      const pdfFile = pages[0].file;
      if (pdfReviewPages.length > 0) {
        setCurrentPage(1);
        setStep(2);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsReading(true);
      setReadingProgressText(
        "Reading your document… this can take a little while for multi-page PDFs."
      );
      setReadingPercent(undefined);

      try {
        const res = await extractOcrText(
          pdfFile,
          language,
          preprocess,
          controller.signal
        );
        if (controller.signal.aborted) return;

        const mapped: ReviewPageItem[] =
          res.pages.length > 0
            ? res.pages.map((p) => ({
                pageId: `${pages[0].pageId}-p${p.page_number}`,
                label: `Page ${p.page_number}`,
                file: pdfFile,
                pdfPageNumber: p.page_number,
                text: p.text,
                originalText: p.text,
                confidence: p.confidence,
                edited: false,
              }))
            : [
                {
                  pageId: `${pages[0].pageId}-p1`,
                  label: "Page 1",
                  file: pdfFile,
                  pdfPageNumber: 1,
                  text: res.full_text,
                  originalText: res.full_text,
                  confidence: res.average_confidence,
                  edited: false,
                },
              ];

        setPdfReviewPages(mapped);
        setCurrentPage(1);
        setStep(2);
      } catch (err) {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setExtractError(
          err instanceof Error ? err.message : "Could not extract text."
        );
      } finally {
        setIsReading(false);
        setReadingProgressText("");
        setReadingPercent(undefined);
      }
      return;
    }

    // Multiple images: read only pages not yet marked "done"
    const toRead = pages.filter((p) => p.readStatus !== "done");
    if (toRead.length === 0) {
      setCurrentPage(1);
      setStep(2);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsReading(true);
    let completed = 0;
    const total = toRead.length;
    setReadingProgressText(`Reading page 1 of ${total}…`);
    setReadingPercent(0);

    let cursor = 0;
    let hadError = false;

    const worker = async () => {
      while (cursor < toRead.length && !controller.signal.aborted) {
        const idx = cursor;
        cursor += 1;
        const target = toRead[idx];
        if (!target) break;

        setPages((prev) =>
          prev.map((p) =>
            p.pageId === target.pageId
              ? { ...p, readStatus: "reading", readError: undefined }
              : p
          )
        );

        try {
          const res = await extractOcrText(
            target.file,
            language,
            preprocess,
            controller.signal
          );
          if (controller.signal.aborted) break;

          setPages((prev) =>
            prev.map((p) =>
              p.pageId === target.pageId
                ? {
                    ...p,
                    text: res.full_text,
                    originalText: res.full_text,
                    confidence: res.average_confidence,
                    edited: false,
                    readStatus: "done",
                    readError: undefined,
                  }
                : p
            )
          );
        } catch (err) {
          if (
            controller.signal.aborted ||
            (err instanceof DOMException && err.name === "AbortError")
          ) {
            break;
          }
          hadError = true;
          const msg =
            err instanceof Error ? err.message : "Failed to read page.";
          setPages((prev) =>
            prev.map((p) =>
              p.pageId === target.pageId
                ? { ...p, readStatus: "error", readError: msg }
                : p
            )
          );
        } finally {
          completed += 1;
          if (!controller.signal.aborted) {
            const nextNum = Math.min(completed + 1, total);
            setReadingProgressText(
              completed < total
                ? `Reading page ${nextNum} of ${total}…`
                : `Finished reading ${total} ${total === 1 ? "page" : "pages"}`
            );
            setReadingPercent(Math.round((completed / total) * 100));
          }
        }
      }
    };

    try {
      await Promise.all(
        Array.from(
          { length: Math.min(MAX_CONCURRENT_OCR, toRead.length) },
          () => worker()
        )
      );

      if (!controller.signal.aborted && !hadError) {
        setCurrentPage(1);
        setStep(2);
      }
    } finally {
      setIsReading(false);
      setReadingProgressText("");
      setReadingPercent(undefined);
    }
  };

  const handleRetryPage = async (pageId: string) => {
    const target = pages.find((p) => p.pageId === pageId);
    if (!target || isReading) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsReading(true);
    setReadingProgressText("Retrying page…");
    setReadingPercent(undefined);

    setPages((prev) =>
      prev.map((p) =>
        p.pageId === pageId
          ? { ...p, readStatus: "reading", readError: undefined }
          : p
      )
    );

    try {
      const res = await extractOcrText(
        target.file,
        language,
        preprocess,
        controller.signal
      );
      if (controller.signal.aborted) return;

      setPages((prev) =>
        prev.map((p) =>
          p.pageId === pageId
            ? {
                ...p,
                text: res.full_text,
                originalText: res.full_text,
                confidence: res.average_confidence,
                edited: false,
                readStatus: "done",
                readError: undefined,
              }
            : p
        )
      );
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        return;
      }
      const msg = err instanceof Error ? err.message : "Failed to read page.";
      setPages((prev) =>
        prev.map((p) =>
          p.pageId === pageId
            ? { ...p, readStatus: "error", readError: msg }
            : p
        )
      );
    } finally {
      setIsReading(false);
      setReadingProgressText("");
      setReadingPercent(undefined);
    }
  };

  const handleEditPage = (reviewIdx: number, nextText: string) => {
    if (isSinglePdf) {
      setPdfReviewPages((prev) =>
        prev.map((p, idx) =>
          idx === reviewIdx
            ? { ...p, text: nextText, edited: nextText !== p.originalText }
            : p
        )
      );
      return;
    }
    const targetId = reviewPages[reviewIdx]?.pageId;
    if (!targetId) return;
    setPages((prev) =>
      prev.map((p) =>
        p.pageId === targetId
          ? { ...p, text: nextText, edited: nextText !== p.originalText }
          : p
      )
    );
  };

  const handleUndoPage = (reviewIdx: number) => {
    if (isSinglePdf) {
      setPdfReviewPages((prev) =>
        prev.map((p, idx) =>
          idx === reviewIdx ? { ...p, text: p.originalText, edited: false } : p
        )
      );
      return;
    }
    const targetId = reviewPages[reviewIdx]?.pageId;
    if (!targetId) return;
    setPages((prev) =>
      prev.map((p) =>
        p.pageId === targetId
          ? { ...p, text: p.originalText, edited: false }
          : p
      )
    );
  };

  const handleUndoAll = () => {
    if (isSinglePdf) {
      setPdfReviewPages((prev) =>
        prev.map((p) => ({ ...p, text: p.originalText, edited: false }))
      );
      return;
    }
    setPages((prev) =>
      prev.map((p) => ({ ...p, text: p.originalText, edited: false }))
    );
  };

  const handleResetAll = () => {
    abortRef.current?.abort();
    setPages([]);
    setPdfReviewPages([]);
    setCurrentPage(1);
    setExtractError(null);
    setIsReading(false);
    setStep(1);
  };

  const combinedText = reviewPages.map((p) => p.text).join("\n\n");

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-6">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          ...(hub ? [{ label: hub.name, href: hub.route }] : []),
          { label: tool.name },
        ]}
      />

      <header className="flex items-start gap-3.5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md ${tint.soft} ${tint.text}`}
        >
          <ToolIcon name={tool.icon} className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-text">
            {tool.name}
          </h1>
          <p className="text-sm text-muted">{tool.description}</p>
        </div>
      </header>

      <StepIndicator
        steps={STEPS}
        currentStep={step}
        onStepSelect={(next: number) => {
          if (next < step) setStep(next as 1 | 2 | 3);
        }}
      />

      {step === 1 && (
        <ScanAddStep
          accepts={tool.accepts}
          pages={pages}
          onPagesChange={handlePagesChange}
          isTouchDevice={isTouchDevice}
          language={language}
          onLanguageChange={(next) => {
            setLanguage(next);
            setPdfReviewPages([]);
            setPages((prev) =>
              prev.map((p) => ({ ...p, readStatus: "pending" }))
            );
          }}
          preprocess={preprocess}
          onPreprocessChange={(next) => {
            setPreprocess(next);
            setPdfReviewPages([]);
            setPages((prev) =>
              prev.map((p) => ({ ...p, readStatus: "pending" }))
            );
          }}
          isReading={isReading}
          readingProgressText={readingProgressText}
          readingPercent={readingPercent}
          error={extractError}
          onExtract={() => void handleExtract()}
          onCancelRead={handleCancelRead}
          onRetryPage={(id) => void handleRetryPage(id)}
          onContinueWithErrors={() => {
            setCurrentPage(1);
            setStep(2);
          }}
        />
      )}

      {step === 2 && (
        <ScanReviewStep
          pages={reviewPages}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onEditPage={handleEditPage}
          onUndoPage={handleUndoPage}
          onUndoAll={handleUndoAll}
          preprocess={preprocess}
          onBack={() => setStep(1)}
          onContinue={() => setStep(3)}
        />
      )}

      {step === 3 && (
        <ScanExportStep
          isSinglePdf={isSinglePdf}
          sourceFiles={pages.map((p) => p.file)}
          combinedText={combinedText}
          language={language}
          preprocess={preprocess}
          onBack={() => setStep(2)}
          onScanAnother={handleResetAll}
        />
      )}
    </div>
  );
}
