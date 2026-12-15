"use client";

import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Maximize2,
  Plus,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { ImageThumbnail } from "@/components/shared/ImageThumbnail";
import { PageThumbnail, usePdfDocument } from "@/components/shared/PdfPreview";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Disclosure } from "@/components/ui/Disclosure";
import { IconButton } from "@/components/ui/IconButton";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Toggle } from "@/components/ui/Toggle";
import { LanguageSelect } from "@/features/ocr/LanguageSelect";
import {
  MAX_SCAN_PAGES,
  isPdfFile,
  rotateImageFile,
} from "@/features/ocr/imageUtils";
import { formatBytes, getExtension, type FileAcceptSpec } from "@/lib/files";
import { normalizeImageOrientation } from "@/lib/imageOrientation";

export interface ScanPageItem {
  pageId: string;
  file: File;
  text: string;
  originalText: string;
  confidence: number;
  edited: boolean;
  readStatus: "pending" | "reading" | "done" | "error";
  readError?: string;
}

export interface ScanAddStepProps {
  accepts: FileAcceptSpec;
  pages: ScanPageItem[];
  onPagesChange: (next: ScanPageItem[]) => void;
  isTouchDevice: boolean;
  language: string;
  onLanguageChange: (lang: string) => void;
  preprocess: boolean;
  onPreprocessChange: (val: boolean) => void;
  isReading: boolean;
  readingProgressText: string;
  readingPercent?: number;
  error: string | null;
  onExtract: () => void;
  onCancelRead: () => void;
  onRetryPage: (pageId: string) => void;
  onContinueWithErrors: () => void;
}

function makePageId(file: File): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name}`;
}

export function createScanPageItem(file: File): ScanPageItem {
  return {
    pageId: makePageId(file),
    file,
    text: "",
    originalText: "",
    confidence: 0,
    edited: false,
    readStatus: "pending",
  };
}

export function ScanAddStep({
  accepts,
  pages,
  onPagesChange,
  isTouchDevice,
  language,
  onLanguageChange,
  preprocess,
  onPreprocessChange,
  isReading,
  readingProgressText,
  readingPercent,
  error,
  onExtract,
  onCancelRead,
  onRetryPage,
  onContinueWithErrors,
}: ScanAddStepProps) {
  const [mixError, setMixError] = useState<string | null>(null);
  const [heicError, setHeicError] = useState<string | null>(null);
  const [removedBackup, setRemovedBackup] = useState<{
    item: ScanPageItem;
    index: number;
  } | null>(null);
  const [lightboxPage, setLightboxPage] = useState<ScanPageItem | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [rotatingId, setRotatingId] = useState<string | null>(null);

  const cameraRef = useRef<HTMLInputElement>(null);

  const singlePdf = pages.length === 1 && isPdfFile(pages[0].file) ? pages[0].file : null;
  const pdf = usePdfDocument(singlePdf);

  useEffect(() => {
    if (!lightboxPage) return;
    const url = URL.createObjectURL(lightboxPage.file);
    const id = requestAnimationFrame(() => setLightboxUrl(url));
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxPage(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      cancelAnimationFrame(id);
      URL.revokeObjectURL(url);
      setLightboxUrl(null);
      window.removeEventListener("keydown", handleKey);
    };
  }, [lightboxPage]);

  const addIncomingFiles = async (incoming: File[], replaceAll = false) => {
    setMixError(null);
    setHeicError(null);
    setRemovedBackup(null);

    const heic = incoming.find((f) => {
      const ext = getExtension(f.name);
      return ext === ".heic" || ext === ".heif";
    });
    if (heic) {
      setHeicError(
        "This photo format (HEIC) isn't supported. Use the Take a photo option, or export the photo as JPG."
      );
      return;
    }

    const pdfs = incoming.filter(isPdfFile);
    const images = incoming.filter((f) => !isPdfFile(f));

    if (pdfs.length > 0 && images.length > 0) {
      setMixError("Scan photos together, or one PDF at a time.");
      return;
    }
    if (pdfs.length > 1) {
      setMixError("Scan photos together, or one PDF at a time.");
      return;
    }

    if (replaceAll) {
      if (pdfs.length === 1) {
        onPagesChange([createScanPageItem(pdfs[0])]);
        return;
      }
      const capped = images.slice(0, MAX_SCAN_PAGES);
      if (images.length > MAX_SCAN_PAGES) {
        setMixError(`You can scan up to ${MAX_SCAN_PAGES} pages at once.`);
      }
      const normalized = await Promise.all(
        capped.map((img) => normalizeImageOrientation(img))
      );
      onPagesChange(normalized.map(createScanPageItem));
      return;
    }

    // Appending to existing pages
    const existingHasPdf = pages.some((p) => isPdfFile(p.file));
    if (existingHasPdf || pdfs.length > 0) {
      setMixError("Scan photos together, or one PDF at a time.");
      return;
    }

    const remainingSlots = MAX_SCAN_PAGES - pages.length;
    if (remainingSlots <= 0) {
      setMixError(`Maximum of ${MAX_SCAN_PAGES} pages reached.`);
      return;
    }

    const toAdd = images.slice(0, remainingSlots);
    if (images.length > remainingSlots) {
      setMixError(
        `Maximum of ${MAX_SCAN_PAGES} pages reached. Only the first ${remainingSlots} ${
          remainingSlots === 1 ? "page was" : "pages were"
        } added.`
      );
    }
    const normalized = await Promise.all(
      toAdd.map((img) => normalizeImageOrientation(img))
    );
    onPagesChange([...pages, ...normalized.map(createScanPageItem)]);
  };

  const handleCameraPick = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (picked.length === 0) return;
    void addIncomingFiles(picked, false);
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= pages.length) return;
    const next = [...pages];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onPagesChange(next);
  };

  const handleRotate = async (index: number) => {
    const item = pages[index];
    if (!item || isPdfFile(item.file) || rotatingId) return;
    setRotatingId(item.pageId);
    try {
      const rotatedFile = await rotateImageFile(item.file, 90);
      const next = pages.map((p, idx) =>
        idx === index
          ? {
              ...p,
              file: rotatedFile,
              readStatus: "pending" as const,
              readError: undefined,
            }
          : p
      );
      onPagesChange(next);
    } catch {
      setMixError("Could not rotate this image.");
    } finally {
      setRotatingId(null);
    }
  };

  const handleRemove = (index: number) => {
    const item = pages[index];
    if (!item) return;
    setRemovedBackup({ item, index });
    onPagesChange(pages.filter((_, idx) => idx !== index));
  };

  const handleUndoRemove = () => {
    if (!removedBackup) return;
    const next = [...pages];
    next.splice(
      Math.min(removedBackup.index, next.length),
      0,
      removedBackup.item
    );
    onPagesChange(next);
    setRemovedBackup(null);
  };

  const failedPages = pages.filter((p) => p.readStatus === "error");
  const hasSuccessfulPages = pages.some((p) => p.readStatus === "done");
  const isMultiImage = pages.length > 0 && !singlePdf;
  const unreadCount = pages.filter((p) => p.readStatus !== "done").length;

  return (
    <div className="space-y-5">
      <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
        {pages.length === 0 ? (
          <div
            className={`grid gap-4 ${
              isTouchDevice ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
            }`}
          >
            {isTouchDevice && (
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border bg-surface-2 p-6 text-center transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-md bg-hub-ocr-soft text-hub-ocr">
                  <Camera className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-text">Take a photo</p>
                  <p className="text-xs text-muted">
                    Use your camera to scan page by page
                  </p>
                </div>
              </button>
            )}

            <FileDropzone
              value={[]}
              onChange={(picked) => {
                if (picked.length > 0) addIncomingFiles(picked, true);
              }}
              accept={accepts}
              multiple
              maxFiles={MAX_SCAN_PAGES}
              label="Upload photos or a PDF"
              helperText={`Select up to ${MAX_SCAN_PAGES} images (PNG, JPG, TIFF) or one PDF.`}
            />
          </div>
        ) : singlePdf ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-border bg-surface-2 p-3">
              <div className="flex items-center gap-3 min-w-0">
                {pdf.status === "ready" ? (
                  <div className="w-16 shrink-0">
                    <PageThumbnail
                      pageNumber={1}
                      renderPage={pdf.renderPage}
                    />
                  </div>
                ) : (
                  <Badge variant="ocr">PDF</Badge>
                )}
                <div className="min-w-0">
                  <p
                    className="text-sm font-semibold text-text truncate"
                    title={singlePdf.name}
                  >
                    {singlePdf.name}
                  </p>
                  <p className="text-xs text-muted">
                    {formatBytes(singlePdf.size)}
                    {pdf.status === "ready" && pdf.pageCount > 0
                      ? ` · ${pdf.pageCount} ${
                          pdf.pageCount === 1 ? "page" : "pages"
                        }`
                      : ""}
                  </p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onPagesChange([])}
              >
                Replace
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-text">
                {pages.length} {pages.length === 1 ? "page" : "pages"} · ready
                to read
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {isTouchDevice && pages.length < MAX_SCAN_PAGES && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => cameraRef.current?.click()}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    Add another page
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onPagesChange([])}
                >
                  Clear all
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {pages.map((item, idx) => (
                <div
                  key={item.pageId}
                  className="rounded-sm border border-border bg-surface-2 p-2.5 space-y-2"
                >
                  <div className="relative flex justify-center">
                    <button
                      type="button"
                      onClick={() => setLightboxPage(item)}
                      aria-label={`View page ${idx + 1} larger`}
                      className="group relative rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ImageThumbnail file={item.file} alt={`Page ${idx + 1}`} />
                      <span className="absolute bottom-1 right-1 rounded-sm bg-surface/90 p-1 text-text shadow-card opacity-80 group-hover:opacity-100">
                        <Maximize2 className="h-3.5 w-3.5" />
                      </span>
                    </button>
                    <span className="absolute top-1 left-1 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-bold text-text border border-border">
                      {idx + 1}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={`Move page ${idx + 1} earlier`}
                        disabled={idx === 0 || isReading}
                        onClick={() => handleMove(idx, -1)}
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </IconButton>
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={`Move page ${idx + 1} later`}
                        disabled={idx === pages.length - 1 || isReading}
                        onClick={() => handleMove(idx, 1)}
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </IconButton>
                    </div>

                    <div className="flex items-center gap-1">
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={`Rotate page ${idx + 1} 90 degrees`}
                        disabled={rotatingId === item.pageId || isReading}
                        onClick={() => void handleRotate(idx)}
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </IconButton>
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={`Remove page ${idx + 1}`}
                        disabled={isReading}
                        onClick={() => handleRemove(idx)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </IconButton>
                    </div>
                  </div>

                  {item.readStatus === "error" && (
                    <div className="space-y-1.5 pt-1 border-t border-border">
                      <p className="text-xs text-danger">
                        {item.readError ?? "Failed to read page."}
                      </p>
                      <Button
                        size="sm"
                        variant="secondary"
                        fullWidth
                        onClick={() => onRetryPage(item.pageId)}
                      >
                        Try again
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {pages.length < MAX_SCAN_PAGES && (
              <FileDropzone
                value={[]}
                onChange={(picked) => {
                  if (picked.length > 0) addIncomingFiles(picked, false);
                }}
                accept={{
                  extensions: [".png", ".jpg", ".jpeg", ".tiff", ".tif"],
                  mimeTypes: ["image/png", "image/jpeg", "image/tiff"],
                }}
                multiple
                maxFiles={MAX_SCAN_PAGES - pages.length}
                label="Add more photos"
                helperText={`Up to ${MAX_SCAN_PAGES - pages.length} more ${
                  MAX_SCAN_PAGES - pages.length === 1 ? "page" : "pages"
                }.`}
              />
            )}
          </div>
        )}

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleCameraPick}
          className="sr-only"
        />

        {removedBackup && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-surface-2 px-3 py-2 text-xs">
            <span className="text-text">Page removed.</span>
            <Button size="sm" variant="secondary" onClick={handleUndoRemove}>
              Undo
            </Button>
          </div>
        )}

        {heicError && <StatusBanner variant="warning" message={heicError} />}
        {mixError && <StatusBanner variant="warning" message={mixError} />}

        <p className="text-xs text-muted">
          For best results: flat surface, good light, whole page in the frame.
          Larger files and longer documents take more time to read.
        </p>
      </div>

      <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
        <LanguageSelect value={language} onChange={onLanguageChange} />

        <Disclosure title="Advanced">
          <div className="space-y-1.5">
            <Toggle
              checked={preprocess}
              onChange={onPreprocessChange}
              label="Improve image before reading text"
            />
            <p className="text-xs text-muted">
              Straightens, sharpens, and cleans up the image. Turn off if
              results look worse.
            </p>
          </div>
        </Disclosure>
      </div>

      {isReading && (
        <div className="rounded-card border border-border bg-surface p-4 shadow-card flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 min-w-0">
            <ProgressBar
              value={readingPercent}
              label={
                readingProgressText ||
                "Reading your document… this can take a little while for multi-page PDFs."
              }
            />
          </div>
          <Button variant="secondary" size="sm" onClick={onCancelRead}>
            Cancel
          </Button>
        </div>
      )}

      {failedPages.length > 0 && hasSuccessfulPages && !isReading && (
        <div className="space-y-2">
          <StatusBanner
            variant="warning"
            title="Some pages couldn't be read"
            message={`${failedPages.length} ${
              failedPages.length === 1 ? "page" : "pages"
            } failed. Retry failed pages above, or continue to Review with those pages skipped.`}
          />
          <Button variant="secondary" onClick={onContinueWithErrors}>
            Continue to Review (skip failed pages)
          </Button>
        </div>
      )}

      {error && <StatusBanner variant="danger" message={error} />}

      <Button
        variant="primary"
        size="lg"
        fullWidth
        disabled={pages.length === 0 || isReading}
        loading={isReading}
        onClick={onExtract}
      >
        {isMultiImage
          ? unreadCount === 0
            ? "Continue to Review"
            : `Extract text from ${pages.length} ${
                pages.length === 1 ? "page" : "pages"
              }`
          : "Extract text"}
      </Button>

      {lightboxPage && lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Large preview of ${lightboxPage.file.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-text/60 p-4"
        >
          <div className="relative max-h-[90vh] max-w-3xl overflow-auto rounded-xl border border-border bg-surface p-4 shadow-float space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-bold text-text truncate">
                {lightboxPage.file.name}
              </p>
              <IconButton
                aria-label="Close preview"
                onClick={() => setLightboxPage(null)}
              >
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxUrl}
              alt={lightboxPage.file.name}
              className="max-h-[75vh] w-auto rounded-sm object-contain mx-auto"
            />
          </div>
        </div>
      )}
    </div>
  );
}
