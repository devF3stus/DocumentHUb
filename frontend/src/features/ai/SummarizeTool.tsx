"use client";

import { useCallback, useState } from "react";
import { FileText } from "lucide-react";
import { ToolPage } from "@/components/shared/ToolPage";
import { Button } from "@/components/ui/Button";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { generateDocx } from "@/features/convert/api";
import { AiDisclaimer } from "@/features/ai/AiDisclaimer";
import { AiPrivacyNote } from "@/features/ai/AiPrivacyNote";
import { AiResultText } from "@/features/ai/AiResultText";
import {
  AiTextOrFileInput,
  createEmptyAiDocumentState,
  isAiDocumentReady,
  type AiDocumentState,
} from "@/features/ai/AiTextOrFileInput";
import { AiToolGate } from "@/features/ai/AiToolGate";
import { summarizeDocument, type SummaryResult } from "@/features/ai/api";
import { useRecent } from "@/features/recent/RecentProvider";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

export function SummarizeTool({ tool }: { tool: Tool }) {
  const recent = useRecent();
  const [doc, setDoc] = useState<AiDocumentState>(createEmptyAiDocumentState);
  const [preloadFile, setPreloadFile] = useState<File | null>(null);
  const [wordLoading, setWordLoading] = useState(false);
  const [wordError, setWordError] = useState<string | null>(null);

  const { status, progress, result, error, run, reset } =
    useToolRun<SummaryResult>();

  const handlePending = useCallback((loaded: File[]) => {
    const first = loaded[0];
    if (first) setPreloadFile(first);
  }, []);
  usePendingToolFiles(tool, handlePending);

  const handleDocChange = (
    updater: (prev: AiDocumentState) => AiDocumentState
  ) => {
    setDoc(updater);
    if (result) reset();
  };

  const handleRun = () => {
    setWordError(null);
    void run(({ signal }) => summarizeDocument(doc.text, signal));
  };

  const handleStartOver = () => {
    setDoc(createEmptyAiDocumentState());
    setPreloadFile(null);
    setWordError(null);
    reset();
  };

  const combinedText = result
    ? [
        result.summary,
        ...(result.key_points.length > 0
          ? ["", "Key Points:", ...result.key_points.map((p) => `- ${p}`)]
          : []),
      ].join("\n")
    : "";

  const txtDownloadName = getOutputFilename(
    doc.file ? [doc.file] : [],
    tool,
    "summary.txt",
    "txt"
  );

  const docxDownloadName = getOutputFilename(
    doc.file ? [doc.file] : [],
    tool,
    "summary.docx",
    "docx"
  );

  const handleDownloadWord = async () => {
    if (!combinedText || wordLoading) return;
    setWordLoading(true);
    setWordError(null);
    try {
      const wordTitle = doc.file
        ? `Summary of ${doc.file.name}`
        : "Document Summary";
      const { blob } = await generateDocx(combinedText, wordTitle);
      recent.addResult(blob, docxDownloadName, {
        sourceToolId: tool.id,
        sourceLabel: tool.name,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = docxDownloadName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setWordError(
        err instanceof Error
          ? err.message
          : "Could not generate Word document."
      );
    } finally {
      setWordLoading(false);
    }
  };

  const canRun = isAiDocumentReady(doc);

  return (
    <AiToolGate
      alternativeHint="You can still extract text with Scan & OCR."
      alternativeHref="/ocr/scan"
      alternativeLabel="Open Scan & OCR"
    >
      <ToolPage
        tool={tool}
        status={status}
        error={error}
        progress={progress}
        busyLabel="Thinking about your document… this can take up to a minute."
        onCancel={reset}
        dropzone={
          <AiTextOrFileInput
            idPrefix="ai-summarize"
            state={doc}
            onChange={handleDocChange}
            accepts={tool.accepts}
            preloadFile={preloadFile}
            placeholder="Paste the document text you want to summarize..."
          />
        }
        options={
          <div className="space-y-2">
            <AiPrivacyNote />
            {!canRun && !doc.extracting && (
              <p className="text-xs text-muted">
                Upload a document or paste text to summarize.
              </p>
            )}
          </div>
        }
        primaryAction={{
          label: "Summarize document",
          onClick: handleRun,
          disabled: !canRun,
        }}
        result={
          result && (
            <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
              {result.truncated && (
                <StatusBanner
                  variant="info"
                  message="Your text was longer than the server limit, so only the first 12,000 characters were summarized."
                />
              )}
              <AiResultText
                title="Summary"
                text={combinedText}
                downloadFilename={txtDownloadName}
                extraActions={
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={wordLoading}
                    onClick={handleDownloadWord}
                    leftIcon={<FileText className="h-4 w-4" />}
                  >
                    Download as Word
                  </Button>
                }
              />
              {wordError && (
                <StatusBanner variant="danger" message={wordError} />
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
                <AiDisclaimer modelUsed={result.model_used} />
                <Button variant="ghost" size="sm" onClick={handleStartOver}>
                  Start over
                </Button>
              </div>
            </div>
          )
        }
      />
    </AiToolGate>
  );
}
