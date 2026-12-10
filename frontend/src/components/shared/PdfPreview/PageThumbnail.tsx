"use client";

import { Check, RotateCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/Feedback";

export type ThumbnailMode = "keep" | "remove" | "rotate" | "neutral";

export interface PageThumbnailProps {
  pageNumber: number;
  renderPage?: (
    pageNumber: number,
    canvas: HTMLCanvasElement,
    targetWidth?: number,
    signal?: AbortSignal
  ) => Promise<void>;
  previewAvailable?: boolean;
  selected?: boolean;
  mode?: ThumbnailMode;
  rotation?: number;
  badgeText?: string;
  onToggle?: () => void;
}

export function PageThumbnail({
  pageNumber,
  renderPage,
  previewAvailable = true,
  selected = false,
  mode = "neutral",
  rotation = 0,
  badgeText,
  onToggle,
}: PageThumbnailProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [inView, setInView] = useState(false);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !previewAvailable || !renderPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [previewAvailable, renderPage]);

  useEffect(() => {
    if (!inView || !previewAvailable || !renderPage || !canvasRef.current) return;
    const controller = new AbortController();
    const canvas = canvasRef.current;

    renderPage(pageNumber, canvas, 160, controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setRendered(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRendered(false);
      });

    return () => {
      controller.abort();
      const ctx = canvas.getContext("2d");
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [inView, pageNumber, previewAvailable, renderPage]);

  const selectedRing =
    !selected
      ? "border-border bg-surface hover:border-primary"
      : mode === "remove"
      ? "border-danger bg-danger-soft/50 ring-2 ring-danger"
      : "border-primary bg-primary-soft/40 ring-2 ring-primary";

  const visual = (
    <div ref={containerRef} className="space-y-1.5">
      <div className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-sm border border-border bg-surface-2">
        {previewAvailable && renderPage ? (
          <>
            {!rendered && <Skeleton className="absolute inset-0 h-full w-full" />}
            <canvas
              ref={canvasRef}
              style={{ transform: rotation ? `rotate(${rotation}deg)` : undefined }}
              className={`max-h-full max-w-full object-contain transition-transform ${
                rendered ? "opacity-100" : "opacity-0"
              }`}
            />
          </>
        ) : (
          <span className="text-lg font-bold text-muted">{pageNumber}</span>
        )}

        {selected && mode !== "neutral" && (
          <span
            aria-hidden="true"
            className={`absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full shadow-card ${
              mode === "remove"
                ? "bg-danger-soft text-danger"
                : "bg-primary text-on-primary"
            }`}
          >
            {mode === "remove" ? (
              <X className="h-3.5 w-3.5" />
            ) : mode === "rotate" ? (
              <RotateCw className="h-3.5 w-3.5" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
          </span>
        )}

        {badgeText && (
          <span className="absolute bottom-1.5 left-1.5 rounded-sm bg-surface/90 px-1.5 py-0.5 text-[10px] font-bold text-text border border-border">
            {badgeText}
          </span>
        )}
      </div>
      <p className="text-center text-xs font-semibold text-text">
        Page {pageNumber}
      </p>
    </div>
  );

  if (onToggle) {
    return (
      <button
        type="button"
        aria-pressed={selected}
        aria-label={`Page ${pageNumber}`}
        onClick={onToggle}
        className={`w-full rounded-md border p-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${selectedRing}`}
      >
        {visual}
      </button>
    );
  }

  return (
    <div className={`w-full rounded-md border p-2 ${selectedRing}`}>
      {visual}
    </div>
  );
}
