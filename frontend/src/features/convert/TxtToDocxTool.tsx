"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { FromToBadges } from "@/components/shared/FromToBadges";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { TextPreview } from "@/components/shared/TextPreview";
import { ToolPage } from "@/components/shared/ToolPage";
import {
  HelperText,
  Input,
  Label,
  Textarea,
} from "@/components/ui/FormFields";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Tabs } from "@/components/ui/Tabs";
import { txtToDocx } from "@/features/convert/api";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

function makePastedTxtFile(text: string, title?: string): File {
  const stem = title
    ?.trim()
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  const name = stem ? `${stem}.txt` : "pasted-text.txt";
  return new File([text], name, { type: "text/plain;charset=utf-8" });
}

export function TxtToDocxTool({ tool }: { tool: Tool }) {
  const [mode, setMode] = useState<"upload" | "paste">("upload");
  const [files, setFiles] = useState<File[]>([]);
  const [pastedText, setPastedText] = useState("");
  const [title, setTitle] = useState("");
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [encodingWarn, setEncodingWarn] = useState(false);

  const { status, progress, result, error, run, reset } = useToolRun();
  const titleId = useId();
  const titleHelpId = useId();
  const pasteId = useId();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
    setMode("upload");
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

  const activeFile =
    mode === "upload"
      ? file
      : pastedText.trim()
      ? makePastedTxtFile(pastedText, title)
      : null;

  const canRun = Boolean(activeFile);

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <div className="space-y-3">
          <FromToBadges from="TXT" to="DOCX" />
          <Tabs
            activeId={mode}
            onChange={(next) => {
              setMode(next as "upload" | "paste");
              reset();
            }}
            ariaLabel="Text input mode"
            items={[
              {
                id: "upload",
                label: "Upload file",
                content: (
                  <FileDropzone
                    label="Plain text file (.txt)"
                    value={files}
                    onChange={(next) => {
                      setFiles(next);
                      reset();
                    }}
                    accept={tool.accepts}
                  />
                ),
              },
              {
                id: "paste",
                label: "Paste text",
                content: (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor={pasteId}>Text to convert</Label>
                      <span className="text-xs text-muted">
                        {pastedText.length.toLocaleString()} chars
                      </span>
                    </div>
                    <Textarea
                      id={pasteId}
                      rows={8}
                      value={pastedText}
                      onChange={(e) => {
                        setPastedText(e.target.value);
                        reset();
                      }}
                      placeholder="Paste your plain text here..."
                    />
                  </div>
                ),
              },
            ]}
          />
        </div>
      }
      options={
        canRun ? (
          <div className="space-y-4">
            {mode === "upload" && encodingWarn && (
              <StatusBanner
                variant="warning"
                message="Some characters look garbled because this file may not be UTF-8 encoded."
              />
            )}
            {mode === "upload" && previewText !== null && (
              <TextPreview
                text={previewText}
                label="File preview (first lines)"
              />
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
        label: canRun
          ? "Convert to Word"
          : mode === "upload"
          ? "Select a TXT file first"
          : "Paste some text first",
        disabled: !canRun,
        onClick: () => {
          if (!activeFile) return;
          void run(({ signal }) =>
            txtToDocx(activeFile, title || undefined, signal)
          );
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your Word document is ready"
            filename={getOutputFilename(
              activeFile ? [activeFile] : [],
              tool,
              result.filename,
              "docx"
            )}
            blob={result.blob}
            onStartOver={() => {
              setFiles([]);
              setPastedText("");
              setTitle("");
              reset();
            }}
          />
        ) : undefined
      }
    />
  );
}
