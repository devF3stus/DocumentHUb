"use client";

import { Check, Copy, FileSearch, RotateCcw } from "lucide-react";
import { useState } from "react";
import { ImageThumbnail } from "@/components/shared/ImageThumbnail";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Feedback";
import { Textarea } from "@/components/ui/FormFields";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Tabs } from "@/components/ui/Tabs";
import { ConfidenceBadge } from "@/features/ocr/ConfidenceBadge";
import { OriginalViewer } from "@/features/ocr/OriginalViewer";
import { isPdfFile } from "@/features/ocr/imageUtils";

export interface ReviewPageItem {
  pageId: string;
  label: string;
  file: File;
  pdfPageNumber?: number;
  text: string;
  originalText: string;
  confidence: number;
  edited: boolean;
}

export interface ScanReviewStepProps {
  pages: ReviewPageItem[];
  currentPage: number;
  onPageChange: (page: number) => void;
  onEditPage: (pageIndex: number, nextText: string) => void;
  onUndoPage: (pageIndex: number) => void;
  onUndoAll: () => void;
  preprocess: boolean;
  onBack: () => void;
  onContinue: () => void;
}

export function ScanReviewStep({
  pages,
  currentPage,
  onPageChange,
  onEditPage,
  onUndoPage,
  onUndoAll,
  preprocess,
  onBack,
  onContinue,
}: ScanReviewStepProps) {
  const [reviewMode, setReviewMode] = useState("page-by-page");
  const [mobileTab, setMobileTab] = useState("text");
  const [copied, setCopied] = useState(false);
  const [confirmUndoMode, setConfirmUndoMode] = useState<"page" | "all" | null>(
    null
  );

  const safeIndex = Math.min(Math.max(currentPage - 1, 0), Math.max(pages.length - 1, 0));
  const activePage = pages[safeIndex];
  const combinedText = pages.map((p) => p.text).join("\n\n");
  const anyEdited = pages.some((p) => p.edited);
  const allEmpty = pages.every((p) => !p.text.trim());

  const averageConfidence =
    pages.length > 0
      ? pages.reduce((sum, p) => sum + p.confidence, 0) / pages.length
      : 0;

  const activeText = activePage?.text ?? "";
  const wordCount = activeText.trim()
    ? activeText.trim().split(/\s+/).length
    : 0;

  const handleCopy = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  if (allEmpty) {
    return (
      <EmptyState
        icon={<FileSearch className="h-6 w-6" />}
        title="We couldn't find any text"
        message="Try a sharper, well-lit photo with the whole page visible, or turn on image improvement in Advanced settings."
        actions={[
          {
            label: "Try another photo",
            onClick: onBack,
            variant: "primary",
          },
        ]}
      />
    );
  }

  const pageStrip =
    pages.length > 1 ? (
      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted">
          Pages ({pages.length})
        </p>
        <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto lg:max-h-[480px] pb-1">
          {pages.map((p, idx) => {
            const isCurrent = idx === safeIndex;
            const lowConf = p.confidence < 70;
            const isPdf = isPdfFile(p.file);
            return (
              <button
                key={p.pageId}
                type="button"
                onClick={() => {
                  onPageChange(idx + 1);
                  setConfirmUndoMode(null);
                }}
                aria-current={isCurrent ? "page" : undefined}
                className={`relative flex shrink-0 items-center gap-2 rounded-sm border p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isCurrent
                    ? "border-primary bg-primary-soft"
                    : "border-border bg-surface-2 hover:border-primary"
                }`}
              >
                {!isPdf ? (
                  <div className="h-12 w-10 shrink-0 overflow-hidden rounded-sm">
                    <ImageThumbnail file={p.file} alt={`Page ${idx + 1}`} />
                  </div>
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-surface text-xs font-bold text-text border border-border">
                    {idx + 1}
                  </span>
                )}
                <div className="min-w-0 pr-2">
                  <p className="text-xs font-bold text-text">Page {idx + 1}</p>
                  <p className="text-[11px] text-muted">
                    {Math.round(p.confidence)}%
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {lowConf && (
                    <span
                      title="Low confidence"
                      className="h-2 w-2 rounded-full bg-warning"
                    />
                  )}
                  {p.edited && (
                    <span
                      title="Edited"
                      className="h-2 w-2 rounded-full bg-primary"
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    ) : null;

  const textEditorPanel = activePage && (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ConfidenceBadge confidence={activePage.confidence} />
          {pages.length > 1 && (
            <span className="text-xs text-muted">
              Overall: {Math.round(averageConfidence)}%
            </span>
          )}
          {activePage.edited && <Badge variant="ocr">Edited</Badge>}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted">
          <span>
            {wordCount} {wordCount === 1 ? "word" : "words"} &middot;{" "}
            {activeText.length} chars
          </span>
        </div>
      </div>

      {activePage.confidence < 70 && (
        <StatusBanner
          variant="warning"
          title="Low confidence"
          message={`Some text may be wrong. Please read through it and fix any mistakes before exporting. ${
            preprocess
              ? "Try a clearer, well-lit photo if many words are wrong."
              : "Try turning on 'Improve image before reading text' and extracting again."
          }`}
        />
      )}

      <Textarea
        rows={14}
        aria-label={`Extracted text editor for page ${safeIndex + 1}`}
        value={activeText}
        onChange={(e) => {
          onEditPage(safeIndex, e.target.value);
          setConfirmUndoMode(null);
        }}
        placeholder="Extracted text appears here..."
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            leftIcon={
              copied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )
            }
            onClick={() => void handleCopy(activeText)}
          >
            Copy page text
          </Button>
          <span aria-live="polite" className="text-xs font-medium text-success">
            {copied ? "Copied" : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activePage.edited && !confirmUndoMode && (
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => setConfirmUndoMode("page")}
            >
              Undo edits on this page
            </Button>
          )}
          {anyEdited && pages.length > 1 && !confirmUndoMode && (
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => setConfirmUndoMode("all")}
            >
              Undo all edits
            </Button>
          )}
        </div>
      </div>

      {confirmUndoMode && (
        <StatusBanner
          variant="warning"
          title={
            confirmUndoMode === "page"
              ? `Restore original text for Page ${safeIndex + 1}?`
              : "Restore original OCR text for all pages?"
          }
          message="This will undo your manual corrections."
          extra={
            <div className="flex gap-2 pt-1">
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  if (confirmUndoMode === "page") {
                    onUndoPage(safeIndex);
                  } else {
                    onUndoAll();
                  }
                  setConfirmUndoMode(null);
                }}
              >
                Restore original
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setConfirmUndoMode(null)}
              >
                Keep edits
              </Button>
            </div>
          }
        />
      )}
    </div>
  );

  const originalViewerPanel = activePage && (
    <OriginalViewer
      file={activePage.file}
      currentPage={activePage.pdfPageNumber ?? currentPage}
      totalPages={pages.length}
      onPageChange={(next) => {
        onPageChange(next);
        setConfirmUndoMode(null);
      }}
    />
  );

  return (
    <div className="space-y-5">
      <Tabs
        activeId={reviewMode}
        onChange={setReviewMode}
        ariaLabel="Review view mode"
        items={[
          {
            id: "page-by-page",
            label: "Page by page",
            content: (
              <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[180px_1fr]">
                  {pageStrip && <div>{pageStrip}</div>}

                  <div className={pageStrip ? "" : "lg:col-span-2"}>
                    <div className="hidden lg:grid lg:grid-cols-2 lg:gap-5">
                      <div>{originalViewerPanel}</div>
                      <div>{textEditorPanel}</div>
                    </div>

                    <div className="lg:hidden">
                      <Tabs
                        ariaLabel="Review pane"
                        activeId={mobileTab}
                        onChange={setMobileTab}
                        items={[
                          {
                            id: "text",
                            label: "Text",
                            content: textEditorPanel,
                          },
                          {
                            id: "original",
                            label: "Original",
                            content: originalViewerPanel,
                          },
                        ]}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ),
          },
          {
            id: "all-pages",
            label: "All pages",
            content: (
              <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-text">
                    Combined text ({pages.length}{" "}
                    {pages.length === 1 ? "page" : "pages"})
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={
                      copied ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )
                    }
                    onClick={() => void handleCopy(combinedText)}
                  >
                    {copied ? "Copied" : "Copy all text"}
                  </Button>
                </div>
                <Textarea
                  rows={16}
                  readOnly
                  aria-label="Combined extracted text"
                  value={combinedText}
                />
              </div>
            ),
          },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button variant="primary" onClick={onContinue}>
          Continue to export
        </Button>
      </div>
    </div>
  );
}
