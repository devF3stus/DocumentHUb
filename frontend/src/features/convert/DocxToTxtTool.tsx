"use client";

import { useCallback, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { FromToBadges } from "@/components/shared/FromToBadges";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { TextPreview } from "@/components/shared/TextPreview";
import { ToolPage } from "@/components/shared/ToolPage";
import { docxToTxt } from "@/features/convert/api";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun, type BlobToolResult } from "@/lib/useToolRun";

interface TxtResult extends BlobToolResult {
  text: string;
}

export function DocxToTxtTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const { status, progress, result, error, run, reset } =
    useToolRun<TxtResult>();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  usePendingToolFiles(tool, handlePending);

  const file = files[0] ?? null;

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <div className="space-y-3">
          <FromToBadges from="DOCX" to="TXT" />
          <FileDropzone
            label="Word document (.docx)"
            value={files}
            onChange={(next) => {
              setFiles(next);
              reset();
            }}
            accept={tool.accepts}
          />
          <p className="text-xs text-muted">
            Formatting, images, and tables become plain text.
          </p>
        </div>
      }
      primaryAction={{
        label: file ? "Extract Text" : "Select a DOCX file first",
        disabled: !file,
        onClick: () => {
          if (!file) return;
          void run(async ({ signal }) => {
            const res = await docxToTxt(file, signal);
            const text = await res.blob.text();
            return { ...res, text };
          });
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your plain text is ready"
            filename={getOutputFilename(files, tool, result.filename, "txt")}
            blob={result.blob}
            textPreview={<TextPreview text={result.text} label="Extracted text" />}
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
