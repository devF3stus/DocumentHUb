"use client";

import { useCallback, useMemo, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { PageThumbnail, usePdfDocument } from "@/components/shared/PdfPreview";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { Chip } from "@/components/ui/Chip";
import { Disclosure } from "@/components/ui/Disclosure";
import { FieldError, HelperText, Input, Label } from "@/components/ui/FormFields";
import { splitPdf } from "@/features/pdf/api";
import { useLoadPendingFiles } from "@/features/pdf/usePendingPdfFiles";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { useToolRun } from "@/lib/useToolRun";

type SplitMode = "every-page" | "custom" | "every-n";

function normalizeCustomRanges(raw: string): string {
  // Backend expects semicolon-separated groups like "1-3;4-6;7-10"
  return raw
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(";");
}

function buildEveryPageRanges(pageCount: number): string {
  return Array.from({ length: pageCount }, (_, i) => `${i + 1}-${i + 1}`).join(";");
}

function buildEveryNRanges(pageCount: number, n: number): string {
  if (pageCount <= 0 || n < 1) return "";
  const parts: string[] = [];
  for (let start = 1; start <= pageCount; start += n) {
    const end = Math.min(pageCount, start + n - 1);
    parts.push(start === end ? `${start}` : `${start}-${end}`);
  }
  return parts.join(";");
}

export function SplitTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [mode, setMode] = useState<SplitMode>("custom");
  const [customInput, setCustomInput] = useState("1-2;3-4");
  const [everyN, setEveryN] = useState("2");
  const [password, setPassword] = useState("");
  const { status, progress, result, error, run, reset } = useToolRun();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  useLoadPendingFiles(tool, handlePending);

  const file = files[0] ?? null;
  const pdf = usePdfDocument(file);

  const computedRanges = useMemo(() => {
    if (mode === "every-page") {
      return pdf.pageCount > 0 ? buildEveryPageRanges(pdf.pageCount) : "";
    }
    if (mode === "every-n") {
      const n = Number(everyN);
      if (!Number.isInteger(n) || n < 1) return "";
      return pdf.pageCount > 0 ? buildEveryNRanges(pdf.pageCount, n) : "";
    }
    return normalizeCustomRanges(customInput);
  }, [customInput, everyN, mode, pdf.pageCount]);

  const groupCount = computedRanges ? computedRanges.split(";").length : 0;
  const nInvalid = mode === "every-n" && (!Number.isInteger(Number(everyN)) || Number(everyN) < 1);
  const canRun = Boolean(file) && groupCount > 0 && !nInvalid;

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <FileDropzone
          label="PDF to split"
          value={files}
          onChange={(next) => {
            setFiles(next);
            reset();
          }}
          accept={tool.accepts}
        />
      }
      options={
        file ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Split mode</Label>
              <div className="flex flex-wrap gap-2">
                <Chip
                  selected={mode === "custom"}
                  onClick={() => {
                    setMode("custom");
                    reset();
                  }}
                >
                  Custom ranges
                </Chip>
                <Chip
                  selected={mode === "every-page"}
                  onClick={() => {
                    setMode("every-page");
                    reset();
                  }}
                >
                  Every page
                </Chip>
                <Chip
                  selected={mode === "every-n"}
                  onClick={() => {
                    setMode("every-n");
                    reset();
                  }}
                >
                  Every N pages
                </Chip>
              </div>
            </div>

            {mode === "custom" && (
              <div className="space-y-1.5">
                <Label htmlFor="split-ranges">Page ranges</Label>
                <Input
                  id="split-ranges"
                  value={customInput}
                  onChange={(e) => {
                    setCustomInput(e.target.value);
                    reset();
                  }}
                  placeholder="1-3, 4-6, 7-10"
                />
                <HelperText>
                  Separate each output PDF with a comma or semicolon (e.g. 1-3, 4-6, 7-10).
                </HelperText>
              </div>
            )}

            {mode === "every-n" && (
              <div className="space-y-1.5">
                <Label htmlFor="split-every-n">Pages per split file</Label>
                <Input
                  id="split-every-n"
                  type="number"
                  min={1}
                  value={everyN}
                  onChange={(e) => {
                    setEveryN(e.target.value);
                    reset();
                  }}
                  hasError={nInvalid}
                />
                {nInvalid && (
                  <FieldError>Enter a whole number of 1 or more.</FieldError>
                )}
              </div>
            )}

            {groupCount > 0 && (
              <p className="text-xs font-semibold text-primary">
                You&apos;ll get {groupCount} {groupCount === 1 ? "file" : "files"} in a ZIP archive.
              </p>
            )}

            {pdf.status === "ready" && pdf.pageCount > 0 && (
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
                {Array.from({ length: pdf.pageCount }, (_, i) => (
                  <PageThumbnail
                    key={i + 1}
                    pageNumber={i + 1}
                    renderPage={pdf.renderPage}
                  />
                ))}
              </div>
            )}

            <Disclosure title="Encrypted PDF?">
              <div className="space-y-1.5">
                <Label htmlFor="split-password">Current password (optional)</Label>
                <Input
                  id="split-password"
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
          : groupCount > 0
          ? `Split into ${groupCount} files`
          : "Split PDF",
        disabled: !canRun,
        onClick: () => {
          if (!file) return;
          void run(({ signal }) =>
            splitPdf(file, computedRanges, password || undefined, signal)
          );
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your split PDFs are ready"
            filename={getOutputFilename(files, tool, result.filename, "zip")}
            blob={result.blob}
            textPreview="Your pages are in a ZIP file."
            onStartOver={() => {
              setFiles([]);
              setPassword("");
              reset();
            }}
          />
        ) : undefined
      }
    />
  );
}
