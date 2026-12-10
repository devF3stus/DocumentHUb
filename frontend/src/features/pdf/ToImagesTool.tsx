"use client";

import { useCallback, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { usePdfDocument } from "@/components/shared/PdfPreview";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { Chip } from "@/components/ui/Chip";
import { Disclosure } from "@/components/ui/Disclosure";
import { Input, Label } from "@/components/ui/FormFields";
import { pdfToImages } from "@/features/pdf/api";
import { useLoadPendingFiles } from "@/features/pdf/usePendingPdfFiles";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { useToolRun } from "@/lib/useToolRun";

export function ToImagesTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [imageFormat, setImageFormat] = useState<"png" | "jpg">("png");
  const [dpi, setDpi] = useState<150 | 300>(150);
  const [password, setPassword] = useState("");
  const { status, progress, result, error, run, reset } = useToolRun();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  useLoadPendingFiles(tool, handlePending);

  const file = files[0] ?? null;
  const pdf = usePdfDocument(file);

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <FileDropzone
          label="PDF to convert to images"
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
              <Label>Image format</Label>
              <div className="flex flex-wrap gap-2">
                <Chip
                  selected={imageFormat === "png"}
                  onClick={() => {
                    setImageFormat("png");
                    reset();
                  }}
                >
                  PNG
                </Chip>
                <Chip
                  selected={imageFormat === "jpg"}
                  onClick={() => {
                    setImageFormat("jpg");
                    reset();
                  }}
                >
                  JPG
                </Chip>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Quality</Label>
              <div className="flex flex-wrap gap-2">
                <Chip
                  selected={dpi === 150}
                  onClick={() => {
                    setDpi(150);
                    reset();
                  }}
                >
                  Standard (150 DPI)
                </Chip>
                <Chip
                  selected={dpi === 300}
                  onClick={() => {
                    setDpi(300);
                    reset();
                  }}
                >
                  High quality (300 DPI)
                </Chip>
              </div>
            </div>

            <p className="text-xs text-muted">
              {pdf.pageCount > 0
                ? `You'll get a ZIP file with one image per page (${pdf.pageCount} ${
                    pdf.pageCount === 1 ? "image" : "images"
                  }).`
                : "You'll get a ZIP file with one image per page."}
            </p>

            <Disclosure title="Encrypted PDF?">
              <div className="space-y-1.5">
                <Label htmlFor="to-images-password">Current password (optional)</Label>
                <Input
                  id="to-images-password"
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
        label: file ? "Convert to Images" : "Select a PDF first",
        disabled: !file,
        onClick: () => {
          if (!file) return;
          void run(({ signal }) =>
            pdfToImages(file, imageFormat, dpi, password || undefined, signal)
          );
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your images ZIP is ready"
            filename={getOutputFilename(files, tool, result.filename, "zip")}
            blob={result.blob}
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
