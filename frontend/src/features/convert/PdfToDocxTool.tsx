"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { FromToBadges } from "@/components/shared/FromToBadges";
import { PageThumbnail, usePdfDocument } from "@/components/shared/PdfPreview";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { pdfToDocx } from "@/features/convert/api";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

export function PdfToDocxTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const { status, progress, result, error, run, reset } = useToolRun();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  usePendingToolFiles(tool, handlePending);

  const file = files[0] ?? null;
  const pdf = usePdfDocument(file);

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <div className="space-y-3">
          <FromToBadges from="PDF" to="DOCX" />
          <FileDropzone
            label="PDF document (.pdf)"
            value={files}
            onChange={(next) => {
              setFiles(next);
              reset();
            }}
            accept={tool.accepts}
          />
          <StatusBanner
            variant="info"
            message="Works best with digital PDFs (text you can select). For scanned pages or photos, use Scan & OCR instead."
            extra={
              <Link
                href="/ocr/scan"
                className="inline-block text-xs font-semibold text-primary hover:underline"
              >
                Open Scan &amp; OCR &rarr;
              </Link>
            }
          />
        </div>
      }
      options={
        file && pdf.status === "ready" && pdf.pageCount > 0 ? (
          <div className="flex items-center gap-4">
            <div className="w-28 shrink-0">
              <PageThumbnail pageNumber={1} renderPage={pdf.renderPage} />
            </div>
            <p className="text-xs text-muted">
              Detected <strong className="text-text">{pdf.pageCount}</strong>{" "}
              {pdf.pageCount === 1 ? "page" : "pages"} in this PDF.
            </p>
          </div>
        ) : undefined
      }
      primaryAction={{
        label: file ? "Convert to Word" : "Select a PDF first",
        disabled: !file,
        onClick: () => {
          if (!file) return;
          void run(({ signal }) => pdfToDocx(file, signal));
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your Word document is ready"
            filename={getOutputFilename(files, tool, result.filename, "docx")}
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
