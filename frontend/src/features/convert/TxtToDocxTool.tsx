"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { FromToBadges } from "@/components/shared/FromToBadges";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { TextPreview } from "@/components/shared/TextPreview";
import { ToolPage } from "@/components/shared/ToolPage";
import { HelperText, Input, Label } from "@/components/ui/FormFields";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { txtToDocx } from "@/features/convert/api";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

export function TxtToDocxTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState("");
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [encodingWarn, setEncodingWarn] = useState(false);

  const { status, progress, result, error, run, reset } = useToolRun();
  const titleId = useId();
  const titleHelpId = useId();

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
          <FromToBadges from="TXT" to="DOCX" />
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
        file ? (
          <div className="space-y-4">
            {encodingWarn && (
              <StatusBanner
                variant="warning"
                message="Some characters look garbled because this file may not be UTF-8 encoded."
              />
            )}
            {previewText !== null && (
              <TextPreview text={previewText} label="File preview (first lines)" />
            )}
            <div className="space-y-1.5">
              <Label htmlFor={titleId}>Document title (optional)</Label>
              <Input
                id={titleId}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  reset();
                }}
                describedById={titleHelpId}
                placeholder="Optional heading at top of document"
              />
              <HelperText id={titleHelpId}>
                Added as a Heading 1 at the start of the Word document.
              </HelperText>
            </div>
          </div>
        ) : undefined
      }
      primaryAction={{
        label: file ? "Convert to Word" : "Select a TXT file first",
        disabled: !file,
        onClick: () => {
          if (!file) return;
          void run(({ signal }) =>
            txtToDocx(file, title || undefined, signal)
          );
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
              setTitle("");
              reset();
            }}
          />
        ) : undefined
      }
    />
  );
}
