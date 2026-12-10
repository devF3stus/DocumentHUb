"use client";

import { useCallback, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { FromToBadges } from "@/components/shared/FromToBadges";
import { HtmlPreview } from "@/components/shared/HtmlPreview";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { docxToHtml } from "@/features/convert/api";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun, type BlobToolResult } from "@/lib/useToolRun";

interface HtmlResult extends BlobToolResult {
  html: string;
}

export function DocxToHtmlTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const { status, progress, result, error, run, reset } =
    useToolRun<HtmlResult>();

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
          <FromToBadges from="DOCX" to="HTML" />
          <FileDropzone
            label="Word document (.docx)"
            value={files}
            onChange={(next) => {
              setFiles(next);
              reset();
            }}
            accept={tool.accepts}
          />
        </div>
      }
      primaryAction={{
        label: file ? "Convert to HTML" : "Select a DOCX file first",
        disabled: !file,
        onClick: () => {
          if (!file) return;
          void run(async ({ signal }) => {
            const res = await docxToHtml(file, signal);
            const html = await res.blob.text();
            return { ...res, html };
          });
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your HTML file is ready"
            filename={getOutputFilename(files, tool, result.filename, "html")}
            blob={result.blob}
            textPreview={<HtmlPreview html={result.html} />}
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
