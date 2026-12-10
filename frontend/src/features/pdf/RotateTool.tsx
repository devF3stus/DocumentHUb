"use client";

import { useCallback, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { formatPageRanges, PageSelector } from "@/components/shared/PageSelector";
import { PageThumbnail, usePdfDocument } from "@/components/shared/PdfPreview";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { Chip } from "@/components/ui/Chip";
import { Disclosure } from "@/components/ui/Disclosure";
import { Input, Label } from "@/components/ui/FormFields";
import { rotatePdfPages } from "@/features/pdf/api";
import { useLoadPendingFiles } from "@/features/pdf/usePendingPdfFiles";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { useToolRun } from "@/lib/useToolRun";

type RotateAngle = 90 | 180 | 270;
type RotateScope = "all" | "selected";

export function RotateTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [angle, setAngle] = useState<RotateAngle>(90);
  const [scope, setScope] = useState<RotateScope>("all");
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [password, setPassword] = useState("");
  const { status, progress, result, error, run, reset } = useToolRun();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  useLoadPendingFiles(tool, handlePending);

  const file = files[0] ?? null;
  const pdf = usePdfDocument(file);

  const canRun =
    Boolean(file) && (scope === "all" || selectedPages.length > 0);

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <FileDropzone
          label="PDF to rotate"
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
            <div className="space-y-2">
              <Label>Rotation angle</Label>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    [90, "90° right"],
                    [180, "180°"],
                    [270, "90° left"],
                  ] as [RotateAngle, string][]
                ).map(([deg, label]) => (
                  <Chip
                    key={deg}
                    selected={angle === deg}
                    onClick={() => {
                      setAngle(deg);
                      reset();
                    }}
                  >
                    {label}
                  </Chip>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Pages to rotate</Label>
              <div className="flex flex-wrap gap-2">
                <Chip
                  selected={scope === "all"}
                  onClick={() => {
                    setScope("all");
                    reset();
                  }}
                >
                  All pages
                </Chip>
                <Chip
                  selected={scope === "selected"}
                  onClick={() => {
                    setScope("selected");
                    reset();
                  }}
                >
                  Selected pages
                </Chip>
              </div>
            </div>

            {scope === "selected" ? (
              <PageSelector
                pageCount={pdf.pageCount}
                selectedPages={selectedPages}
                onChange={(pages) => {
                  setSelectedPages(pages);
                  reset();
                }}
                mode="rotate"
                previewAvailable={pdf.status === "ready"}
                renderPage={pdf.renderPage}
                rotation={angle}
              />
            ) : (
              pdf.status === "ready" &&
              pdf.pageCount > 0 && (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
                  {Array.from({ length: pdf.pageCount }, (_, i) => (
                    <PageThumbnail
                      key={i + 1}
                      pageNumber={i + 1}
                      renderPage={pdf.renderPage}
                      rotation={angle}
                    />
                  ))}
                </div>
              )
            )}

            <Disclosure title="Encrypted PDF?">
              <div className="space-y-1.5">
                <Label htmlFor="rotate-password">Current password (optional)</Label>
                <Input
                  id="rotate-password"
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
          : scope === "selected" && selectedPages.length === 0
          ? "Select at least 1 page"
          : "Rotate PDF",
        disabled: !canRun,
        onClick: () => {
          if (!file) return;
          const pagesSpec =
            scope === "selected" ? formatPageRanges(selectedPages) : undefined;
          void run(({ signal }) =>
            rotatePdfPages(file, angle, pagesSpec, password || undefined, signal)
          );
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your rotated PDF is ready"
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
