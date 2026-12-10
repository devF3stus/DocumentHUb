"use client";

import { useCallback, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { FromToBadges } from "@/components/shared/FromToBadges";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { mergeDocx } from "@/features/convert/api";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

export function MergeDocxTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const { status, progress, result, error, run, reset } = useToolRun();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  usePendingToolFiles(tool, handlePending);

  const canRun = files.length >= 2;

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <div className="space-y-3">
          <FromToBadges from="DOCX" to="DOCX" />
          <FileDropzone
            label="Word documents to merge (in order)"
            value={files}
            onChange={(next) => {
              setFiles(next);
              reset();
            }}
            accept={tool.accepts}
            multiple
            minFiles={2}
            orderMatters
          />
        </div>
      }
      primaryAction={{
        label: canRun ? "Merge documents" : "Add at least 2 DOCX files",
        disabled: !canRun,
        onClick: () => {
          void run(({ signal }) => mergeDocx(files, signal));
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your merged Word document is ready"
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
