"use client";

import { useCallback, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { ToolPage } from "@/components/shared/ToolPage";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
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
import { compareDocuments, type ComparisonResult } from "@/features/ai/api";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

function ComparisonSection({
  title,
  items,
}: {
  title: string;
  items: string[];
}) {
  return (
    <div className="rounded-sm border border-border bg-surface-2 p-4 space-y-2">
      <h3 className="text-sm font-bold tracking-tight text-text">{title}</h3>
      {items.length === 0 ? (
        <p className="text-xs text-muted">None identified.</p>
      ) : (
        <ul className="list-disc pl-5 space-y-1 text-sm text-text leading-relaxed">
          {items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CompareTool({ tool }: { tool: Tool }) {
  const [docA, setDocA] = useState<AiDocumentState>(createEmptyAiDocumentState);
  const [docB, setDocB] = useState<AiDocumentState>(createEmptyAiDocumentState);
  const [preloadA, setPreloadA] = useState<File | null>(null);
  const [preloadB, setPreloadB] = useState<File | null>(null);

  const { status, progress, result, error, run, reset } =
    useToolRun<ComparisonResult>();

  const handlePending = useCallback((loaded: File[]) => {
    if (loaded[0]) setPreloadA(loaded[0]);
    if (loaded[1]) setPreloadB(loaded[1]);
  }, []);
  usePendingToolFiles(tool, handlePending);

  const handleSwap = () => {
    setDocA(docB);
    setDocB(docA);
    if (result) reset();
  };

  const handleRun = () => {
    void run(({ signal }) => compareDocuments(docA.text, docB.text, signal));
  };

  const handleStartOver = () => {
    setDocA(createEmptyAiDocumentState());
    setDocB(createEmptyAiDocumentState());
    setPreloadA(null);
    setPreloadB(null);
    reset();
  };

  const canRun = isAiDocumentReady(docA) && isAiDocumentReady(docB);

  const plainExport = result
    ? [
        "What's the same:",
        ...(result.similarities.length > 0
          ? result.similarities.map((s) => `- ${s}`)
          : ["- None identified."]),
        "",
        "What's different:",
        ...(result.differences.length > 0
          ? result.differences.map((d) => `- ${d}`)
          : ["- None identified."]),
        "",
        "What's inconsistent:",
        ...(result.inconsistencies.length > 0
          ? result.inconsistencies.map((i) => `- ${i}`)
          : ["- None identified."]),
      ].join("\n")
    : "";

  return (
    <AiToolGate>
      <ToolPage
        tool={tool}
        status={status}
        error={error}
        progress={progress}
        busyLabel="Thinking about your document… this can take up to a minute."
        onCancel={reset}
        dropzone={
          <div className="space-y-5">
            <div className="rounded-sm border border-border bg-surface p-4 space-y-3">
              <h2 className="text-sm font-bold tracking-tight text-text">
                Document A
              </h2>
              <AiTextOrFileInput
                idPrefix="ai-compare-a"
                label="Document A text"
                state={docA}
                onChange={(updater) => {
                  setDocA(updater);
                  if (result) reset();
                }}
                accepts={tool.accepts}
                preloadFile={preloadA}
                placeholder="Paste Document A text here..."
              />
            </div>

            <div className="flex justify-center">
              <IconButton
                variant="secondary"
                aria-label="Swap Document A and Document B"
                onClick={handleSwap}
              >
                <ArrowLeftRight className="h-4 w-4" />
              </IconButton>
            </div>

            <div className="rounded-sm border border-border bg-surface p-4 space-y-3">
              <h2 className="text-sm font-bold tracking-tight text-text">
                Document B
              </h2>
              <AiTextOrFileInput
                idPrefix="ai-compare-b"
                label="Document B text"
                state={docB}
                onChange={(updater) => {
                  setDocB(updater);
                  if (result) reset();
                }}
                accepts={tool.accepts}
                preloadFile={preloadB}
                placeholder="Paste Document B text here..."
              />
            </div>
          </div>
        }
        options={
          <div className="space-y-2">
            <AiPrivacyNote />
            {!canRun && !docA.extracting && !docB.extracting && (
              <p className="text-xs text-muted">
                Provide Document A and Document B to compare.
              </p>
            )}
          </div>
        }
        primaryAction={{
          label: "Compare documents",
          onClick: handleRun,
          disabled: !canRun,
        }}
        result={
          result && (
            <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
              <ComparisonSection
                title="What's the same"
                items={result.similarities}
              />
              <ComparisonSection
                title="What's different"
                items={result.differences}
              />
              {result.inconsistencies.length > 0 && (
                <ComparisonSection
                  title="What's inconsistent"
                  items={result.inconsistencies}
                />
              )}

              <AiResultText
                title="Full comparison text"
                text={plainExport}
                downloadFilename={getOutputFilename(
                  docA.file ? [docA.file] : [],
                  tool,
                  "comparison.txt",
                  "txt"
                )}
              />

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
