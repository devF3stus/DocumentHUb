"use client";

import { useCallback, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { formatPageRanges, PageSelector } from "@/components/shared/PageSelector";
import { usePdfDocument } from "@/components/shared/PdfPreview";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { Disclosure } from "@/components/ui/Disclosure";
import { Input, Label } from "@/components/ui/FormFields";
import { extractPdfPages } from "@/features/pdf/api";
import { useLoadPendingFiles } from "@/features/pdf/usePendingPdfFiles";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { useToolRun } from "@/lib/useToolRun";

export function ExtractTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [password, setPassword] = useState("");
  const { status, progress, result, error, run, reset } = useToolRun();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  useLoadPendingFiles(tool, handlePending);

  const file = files[0] ?? null;
  const pdf = usePdfDocument(file);
  const canRun = Boolean(file) && selectedPages.length > 0;

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <FileDropzone
          label="PDF to extract pages from"
          value={files}
          onChange={(next) => {
            setFiles(next);
            setSelectedPages([]);
            reset();
          }}
          accept={tool.accepts}
        />
      }
      options={
        file ? (
          <div className="space-y-4">
            <PageSelector
              pageCount={pdf.pageCount}
              selectedPages={selectedPages}
              onChange={(pages) => {
                setSelectedPages(pages);
                reset();
              }}
              mode="keep"
              previewAvailable={pdf.status === "ready"}
              renderPage={pdf.renderPage}
            />
            <Disclosure title="Encrypted PDF?">
              <div className="space-y-1.5">
                <Label htmlFor="extract-password">Current password (optional)</Label>
                <Input
                  id="extract-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </Disclosure>
          </div>
        ) : undefined
      }
      primaryAction={{
        label: !file
          ? "Select a PDF first"
          : selectedPages.length === 0
          ? "Select at least 1 page"
          : `Extract ${selectedPages.length} ${
              selectedPages.length === 1 ? "page" : "pages"
            }`,
        disabled: !canRun,
        onClick: () => {
          if (!file) return;
          const spec = formatPageRanges(selectedPages);
          void run(({ signal }) =>
            extractPdfPages(file, spec, password || undefined, signal)
          );
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your extracted PDF is ready"
            filename={getOutputFilename(files, tool, result.filename, "pdf")}
            blob={result.blob}
            onStartOver={() => {
              setFiles([]);
              setSelectedPages([]);
              setPassword("");
              reset();
            }}
          />
        ) : undefined
      }
    />
  );
}
