"use client";

import { useCallback, useEffect, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { FromToBadges } from "@/components/shared/FromToBadges";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { TextPreview } from "@/components/shared/TextPreview";
import { ToolPage } from "@/components/shared/ToolPage";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { txtToPdf } from "@/features/convert/api";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

export function TxtToPdfTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [encodingWarn, setEncodingWarn] = useState(false);

  const { status, progress, result, error, run, reset } = useToolRun();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  usePendingToolFiles(tool, handlePending);

  const file = files[0] ?? null;

  useEffect(() => {
    let cancelled = false;
    if (!file) {
      const id = requestAnimationFrame(() => {
        if (!cancelled) {
          setPreviewText(null);
          setEncodingWarn(false);
        }
      });
      return () => {
        cancelled = true;
        cancelAnimationFrame(id);
      };
    }

    file
      .slice(0, 16_384)
      .text()
      .then((txt) => {
        if (cancelled) return;
        setPreviewText(txt);
        setEncodingWarn(txt.includes("\uFFFD"));
      })
      .catch(() => {
        if (!cancelled) setPreviewText(null);
      });

    return () => {
      cancelled = true;
    };
  }, [file]);

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <div className="space-y-3">
          <FromToBadges from="TXT" to="PDF" />
          <FileDropzone
            label="Plain text file (.txt)"
            value={files}
            onChange={(next) => {
              setFiles(next);
              reset();
            }}
            accept={tool.accepts}
          />
        </div>
      }
      options={
        file && (encodingWarn || previewText !== null) ? (
          <div className="space-y-3">
            {encodingWarn && (
              <StatusBanner
                variant="warning"
                message="Some characters look garbled because this file may not be UTF-8 encoded."
              />
            )}
            {previewText !== null && (
              <TextPreview text={previewText} label="File preview (first lines)" />
            )}
          </div>
        ) : undefined
      }
      primaryAction={{
        label: file ? "Convert to PDF" : "Select a TXT file first",
        disabled: !file,
        onClick: () => {
          if (!file) return;
          void run(({ signal }) => txtToPdf(file, signal));
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your PDF is ready"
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
