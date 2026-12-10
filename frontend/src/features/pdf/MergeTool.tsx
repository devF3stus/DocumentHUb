"use client";

import { useCallback, useEffect, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { mergePdfs } from "@/features/pdf/api";
import { useLoadPendingFiles } from "@/features/pdf/usePendingPdfFiles";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { useToolRun } from "@/lib/useToolRun";

export function MergeTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [pageCounts, setPageCounts] = useState<Record<string, number>>({});
  const { status, progress, result, error, run, reset } = useToolRun();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  useLoadPendingFiles(tool, handlePending);

  useEffect(() => {
    let cancelled = false;
    if (files.length === 0) return;

    const loadCounts = async () => {
      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url
        ).toString();

        const next: Record<string, number> = {};
        for (const f of files) {
          const key = `${f.name}-${f.size}-${f.lastModified}`;
          try {
            const buf = await f.arrayBuffer();
            const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
            next[key] = doc.numPages;
            void doc.cleanup();
          } catch {
            // Encrypted or unreadable PDF — skip page count silently
          }
        }
        if (!cancelled) setPageCounts(next);
      } catch {
        // Ignore preview library errors
      }
    };

    void loadCounts();
    return () => {
      cancelled = true;
    };
  }, [files]);

  const totalPages = files.reduce((sum, f) => {
    const key = `${f.name}-${f.size}-${f.lastModified}`;
    return sum + (pageCounts[key] ?? 0);
  }, 0);
  const allCountsKnown =
    files.length > 0 &&
    files.every((f) => typeof pageCounts[`${f.name}-${f.size}-${f.lastModified}`] === "number");

  const canRun = files.length >= 2;

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <div className="space-y-3">
          <FileDropzone
            label="PDF files to merge (in order)"
            value={files}
            onChange={(next) => {
              setFiles(next);
              reset();
            }}
            accept={tool.accepts}
            multiple
            minFiles={2}
            orderMatters
          />
          {files.length > 0 && (
            <p className="text-xs text-muted">
              {files.length} {files.length === 1 ? "file" : "files"}
              {allCountsKnown ? ` · ${totalPages} pages total` : ""}
            </p>
          )}
        </div>
      }
      primaryAction={{
        label: canRun ? "Merge PDFs" : "Add at least 2 PDFs",
        disabled: !canRun,
        onClick: () => {
          void run(({ signal }) => mergePdfs(files, signal));
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your merged PDF is ready"
            filename={getOutputFilename(files, tool, result.filename, "pdf")}
            blob={result.blob}
            onStartOver={() => {
              setFiles([]);
              reset();
            }}
          />
        ) : undefined
      }
    />
  );
}
