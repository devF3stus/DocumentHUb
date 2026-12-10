"use client";

import { useCallback, useState } from "react";
import { ToolPage } from "@/components/shared/ToolPage";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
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
import {
  classifyDocument,
  type ClassificationResult,
} from "@/features/ai/api";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

function getConfidenceMeta(confidence: number) {
  const pct = Math.round(confidence * 100);
  if (pct >= 85) {
    return { variant: "success" as const, label: `${pct}% · High confidence` };
  }
  if (pct >= 70) {
    return { variant: "neutral" as const, label: `${pct}% · Good confidence` };
  }
  return { variant: "warning" as const, label: `${pct}% · Low confidence` };
}

export function ClassifyTool({ tool }: { tool: Tool }) {
  const [doc, setDoc] = useState<AiDocumentState>(createEmptyAiDocumentState);
  const [preloadFile, setPreloadFile] = useState<File | null>(null);

  const { status, progress, result, error, run, reset } =
    useToolRun<ClassificationResult>();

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
    void run(({ signal }) => classifyDocument(doc.text, signal));
  };

  const handleStartOver = () => {
    setDoc(createEmptyAiDocumentState());
    setPreloadFile(null);
    reset();
  };

  const confidenceMeta = result
    ? getConfidenceMeta(result.confidence)
    : null;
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
            idPrefix="ai-classify"
            state={doc}
            onChange={handleDocChange}
            accepts={tool.accepts}
            preloadFile={preloadFile}
            placeholder="Paste document text to identify its category..."
          />
        }
        options={
          <div className="space-y-2">
            <AiPrivacyNote />
            {!canRun && !doc.extracting && (
              <p className="text-xs text-muted">
                Upload a document or paste text to classify.
              </p>
            )}
          </div>
        }
        primaryAction={{
          label: "Classify document",
          onClick: handleRun,
          disabled: !canRun,
        }}
        result={
          result && (
            <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted">
                  Detected category
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Badge
                    variant="ai"
                    className="px-3.5 py-1.5 text-sm font-bold"
                  >
                    {result.category}
                  </Badge>
                  {confidenceMeta && (
                    <Badge variant={confidenceMeta.variant}>
                      {confidenceMeta.label}
                    </Badge>
                  )}
                </div>
              </div>

              {result.reasoning && (
                <AiResultText
                  title="Reasoning"
                  text={result.reasoning}
                  downloadFilename={getOutputFilename(
                    doc.file ? [doc.file] : [],
                    tool,
                    "classification.txt",
                    "txt"
                  )}
                />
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
