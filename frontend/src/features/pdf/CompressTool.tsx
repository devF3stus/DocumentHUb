"use client";

import { useCallback, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { Disclosure } from "@/components/ui/Disclosure";
import { Input, Label } from "@/components/ui/FormFields";
import { compressPdf } from "@/features/pdf/api";
import { useLoadPendingFiles } from "@/features/pdf/usePendingPdfFiles";
import { formatBytes, getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { useToolRun } from "@/lib/useToolRun";

export function CompressTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [password, setPassword] = useState("");
  const { status, progress, result, error, run, reset } = useToolRun();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  useLoadPendingFiles(tool, handlePending);

  const file = files[0] ?? null;

  const sizeSummary = (() => {
    if (!file || !result) return undefined;
    const before = file.size;
    const after = result.blob.size;
    if (after >= before) {
      return `${formatBytes(before)} → ${formatBytes(after)}. This PDF is already well optimized; it couldn't be made smaller.`;
    }
    const pct = Math.round(((before - after) / before) * 100);
    return `${formatBytes(before)} → ${formatBytes(after)} · ${pct}% smaller`;
  })();

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <div className="space-y-2">
          <FileDropzone
            label="PDF to compress"
            value={files}
            onChange={(next) => {
              setFiles(next);
              reset();
            }}
            accept={tool.accepts}
          />
          {file && (
            <p className="text-xs text-muted">
              Original size: <strong className="text-text">{formatBytes(file.size)}</strong>
            </p>
          )}
        </div>
      }
      options={
        file ? (
          <Disclosure title="Encrypted PDF?">
            <div className="space-y-1.5">
              <Label htmlFor="compress-password">Current password (optional)</Label>
              <Input
                id="compress-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </Disclosure>
        ) : undefined
      }
      primaryAction={{
        label: file ? "Compress PDF" : "Select a PDF first",
        disabled: !file,
        onClick: () => {
          if (!file) return;
          void run(({ signal }) =>
            compressPdf(file, password || undefined, signal)
          );
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your compressed PDF is ready"
            filename={getOutputFilename(files, tool, result.filename, "pdf")}
            blob={result.blob}
            textPreview={sizeSummary}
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
