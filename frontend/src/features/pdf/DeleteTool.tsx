"use client";

import { useCallback, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { formatPageRanges, PageSelector } from "@/components/shared/PageSelector";
import { usePdfDocument } from "@/components/shared/PdfPreview";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { Disclosure } from "@/components/ui/Disclosure";
import { Input, Label } from "@/components/ui/FormFields";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { deletePdfPages } from "@/features/pdf/api";
import { useLoadPendingFiles } from "@/features/pdf/usePendingPdfFiles";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { useToolRun } from "@/lib/useToolRun";

export function DeleteTool({ tool }: { tool: Tool }) {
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

  const deletingAll =
    pdf.pageCount > 0 && selectedPages.length >= pdf.pageCount;
  const canRun = Boolean(file) && selectedPages.length > 0 && !deletingAll;

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <FileDropzone
          label="PDF to remove pages from"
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
              mode="remove"
              previewAvailable={pdf.status === "ready"}
              renderPage={pdf.renderPage}
            />
            {deletingAll && (
              <StatusBanner
                variant="warning"
                message="You can't delete all pages. Keep at least one."
              />
            )}
            <Disclosure title="Encrypted PDF?">
              <div className="space-y-1.5">
                <Label htmlFor="delete-password">Current password (optional)</Label>
                <Input
                  id="delete-password"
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
          ? "Select pages to delete"
          : `Delete ${selectedPages.length} ${
              selectedPages.length === 1 ? "page" : "pages"
            }`,
        disabled: !canRun,
        onClick: () => {
          if (!file) return;
          const spec = formatPageRanges(selectedPages);
          void run(({ signal }) =>
            deletePdfPages(file, spec, password || undefined, signal)
          );
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your updated PDF is ready"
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
