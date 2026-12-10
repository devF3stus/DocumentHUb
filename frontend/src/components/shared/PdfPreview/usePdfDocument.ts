"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

export type PdfLoadStatus = "idle" | "loading" | "ready" | "encrypted" | "error";

export interface UsePdfDocumentResult {
  status: PdfLoadStatus;
  pageCount: number;
  renderPage: (
    pageNumber: number,
    canvas: HTMLCanvasElement,
    targetWidth?: number,
    signal?: AbortSignal
  ) => Promise<void>;
}

type DestroyablePdfDoc = PDFDocumentProxy & { destroy?: () => Promise<void> };

export function usePdfDocument(file: File | null): UsePdfDocumentResult {
  const [status, setStatus] = useState<PdfLoadStatus>(file ? "loading" : "idle");
  const [pageCount, setPageCount] = useState<number>(0);
  const docRef = useRef<DestroyablePdfDoc | null>(null);

  useEffect(() => {
    let cancelled = false;

    const cleanupDoc = () => {
      if (docRef.current) {
        void docRef.current.cleanup();
        void docRef.current.destroy?.();
        docRef.current = null;
      }
    };

    if (!file) {
      cleanupDoc();
      const id = requestAnimationFrame(() => {
        if (!cancelled) {
          setStatus("idle");
          setPageCount(0);
        }
      });
      return () => {
        cancelled = true;
        cancelAnimationFrame(id);
      };
    }

    const load = async () => {
      cleanupDoc();
      setStatus("loading");
      setPageCount(0);

      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url
        ).toString();

        const buffer = await file.arrayBuffer();
        if (cancelled) return;

        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(buffer),
        });
        const pdf = await loadingTask.promise;

        if (cancelled) {
          void (pdf as DestroyablePdfDoc).cleanup();
          void (pdf as DestroyablePdfDoc).destroy?.();
          return;
        }

        docRef.current = pdf;
        setPageCount(pdf.numPages);
        setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : "";
        const msg = err instanceof Error ? err.message.toLowerCase() : "";
        if (name === "PasswordException" || msg.includes("password")) {
          setStatus("encrypted");
        } else {
          setStatus("error");
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
      cleanupDoc();
    };
  }, [file]);

  const renderPage = useCallback(
    async (
      pageNumber: number,
      canvas: HTMLCanvasElement,
      targetWidth = 160,
      signal?: AbortSignal
    ) => {
      const pdf = docRef.current;
      if (!pdf || signal?.aborted) return;

      const page = await pdf.getPage(pageNumber);
      if (signal?.aborted) return;

      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.max(0.2, targetWidth / Math.max(1, baseViewport.width));
      const viewport = page.getViewport({ scale });

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);

      const ctx = canvas.getContext("2d");
      if (!ctx || signal?.aborted) return;

      const renderTask = page.render({
        canvas,
        canvasContext: ctx,
        viewport,
      });

      if (signal) {
        signal.addEventListener("abort", () => {
          renderTask.cancel();
        });
      }

      try {
        await renderTask.promise;
      } catch (err) {
        const name = err instanceof Error ? err.name : "";
        if (name !== "RenderingCancelledException") {
          throw err;
        }
      } finally {
        page.cleanup();
      }
    },
    []
  );

  return { status, pageCount, renderPage };
}
