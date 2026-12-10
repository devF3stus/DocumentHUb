"use client";

import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePdfDocument } from "@/components/shared/PdfPreview";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { fileTypeLabel, getExtension } from "@/lib/files";

export interface OriginalViewerProps {
  file: File;
  currentPage: number;
  totalPages: number;
  onPageChange?: (page: number) => void;
}

export function OriginalViewer({
  file,
  currentPage,
  totalPages,
  onPageChange,
}: OriginalViewerProps) {
  const isPdf =
    getExtension(file.name) === ".pdf" || file.type === "application/pdf";
  const [zoom, setZoom] = useState(1);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [imgBroken, setImgBroken] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdf = usePdfDocument(isPdf ? file : null);

  useEffect(() => {
    if (isPdf) return;
    const url = URL.createObjectURL(file);
    const id = requestAnimationFrame(() => {
      setImgUrl(url);
      setImgBroken(false);
    });
    return () => {
      cancelAnimationFrame(id);
      URL.revokeObjectURL(url);
    };
  }, [file, isPdf]);

  useEffect(() => {
    if (!isPdf || pdf.status !== "ready" || !canvasRef.current) return;
    const controller = new AbortController();
    const targetWidth = Math.round(480 * zoom);
    void pdf
      .renderPage(currentPage, canvasRef.current, targetWidth, controller.signal)
      .catch(() => {});
    return () => controller.abort();
  }, [currentPage, isPdf, pdf, zoom]);

  const effectiveTotal = isPdf && pdf.pageCount > 0 ? pdf.pageCount : totalPages;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <IconButton
            aria-label="Zoom out"
            size="sm"
            variant="secondary"
            disabled={zoom <= 0.6}
            onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
          >
            <ZoomOut className="h-4 w-4" />
          </IconButton>
          <Button size="sm" variant="secondary" onClick={() => setZoom(1)}>
            Fit ({Math.round(zoom * 100)}%)
          </Button>
          <IconButton
            aria-label="Zoom in"
            size="sm"
            variant="secondary"
            disabled={zoom >= 2.5}
            onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
          >
            <ZoomIn className="h-4 w-4" />
          </IconButton>
        </div>

        {effectiveTotal > 1 && onPageChange && (
          <div className="flex items-center gap-1.5">
            <IconButton
              aria-label="Previous page"
              size="sm"
              variant="secondary"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </IconButton>
            <span className="text-xs font-semibold text-text">
              Page {currentPage} of {effectiveTotal}
            </span>
            <IconButton
              aria-label="Next page"
              size="sm"
              variant="secondary"
              disabled={currentPage >= effectiveTotal}
              onClick={() => onPageChange(currentPage + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </IconButton>
          </div>
        )}
      </div>

      <div
        tabIndex={0}
        aria-label="Original document viewer"
        className="h-[400px] overflow-auto rounded-sm border border-border bg-surface-2 p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {isPdf ? (
          pdf.status === "ready" ? (
            <canvas ref={canvasRef} className="mx-auto block rounded-sm" />
          ) : (
            <div className="flex h-full items-center justify-center">
              <Badge variant="neutral">PDF</Badge>
            </div>
          )
        ) : imgUrl && !imgBroken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imgUrl}
            alt={file.name}
            onError={() => setImgBroken(true)}
            style={{ width: `${Math.round(zoom * 100)}%` }}
            className="mx-auto block max-w-none rounded-sm"
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <Badge variant="neutral">
              {fileTypeLabel(file.name, file.type)}
            </Badge>
          </div>
        )}
      </div>
    </div>
  );
}
