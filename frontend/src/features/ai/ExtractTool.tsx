"use client";

import { useCallback, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { ToolPage } from "@/components/shared/ToolPage";
import { Button } from "@/components/ui/Button";
import { AiDisclaimer } from "@/features/ai/AiDisclaimer";
import { AiPrivacyNote } from "@/features/ai/AiPrivacyNote";
import {
  AiTextOrFileInput,
  createEmptyAiDocumentState,
  isAiDocumentReady,
  type AiDocumentState,
} from "@/features/ai/AiTextOrFileInput";
import { AiToolGate } from "@/features/ai/AiToolGate";
import {
  extractInformation,
  type ExtractionResult,
} from "@/features/ai/api";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

function downloadTextBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function ExtractTool({ tool }: { tool: Tool }) {
  const [doc, setDoc] = useState<AiDocumentState>(createEmptyAiDocumentState);
  const [preloadFile, setPreloadFile] = useState<File | null>(null);
  const [copiedRow, setCopiedRow] = useState<string | null>(null);

  const { status, progress, result, error, run, reset } =
    useToolRun<ExtractionResult>();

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
    void run(({ signal }) => extractInformation(doc.text, signal));
  };

  const handleStartOver = () => {
    setDoc(createEmptyAiDocumentState());
    setPreloadFile(null);
    reset();
  };

  const handleCopyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedRow(key);
      setTimeout(() => setCopiedRow(null), 2000);
    } catch {
      // Clipboard may be unavailable
    }
  };

  const rows: Array<{ key: string; label: string; values: string[] }> = result
    ? [
        {
          key: "document_type",
          label: "Document type",
          values: result.document_type ? [result.document_type] : [],
        },
        {
          key: "entities",
          label: "People & organizations",
          values: result.entities,
        },
        { key: "dates", label: "Dates", values: result.dates },
        { key: "amounts", label: "Amounts", values: result.amounts },
      ]
    : [];

  const handleDownloadJson = () => {
    if (!result) return;
    const filename = getOutputFilename(
      doc.file ? [doc.file] : [],
      tool,
      "extracted.json",
      "json"
    );
    downloadTextBlob(
      JSON.stringify(result, null, 2),
      filename,
      "application/json;charset=utf-8"
    );
  };

  const handleDownloadCsv = () => {
    if (!result) return;
    const csvLines = [
      "Field,Value",
      ...rows.map(
        (row) =>
          `${escapeCsvCell(row.label)},${escapeCsvCell(row.values.join("; "))}`
      ),
    ];
    const filename = getOutputFilename(
      doc.file ? [doc.file] : [],
      tool,
      "extracted.csv",
      "csv"
    );
    downloadTextBlob(csvLines.join("\n"), filename, "text/csv;charset=utf-8");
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
            idPrefix="ai-extract"
            state={doc}
            onChange={handleDocChange}
            accepts={tool.accepts}
            preloadFile={preloadFile}
            placeholder="Paste document text to extract names, dates, and amounts..."
          />
        }
        options={
          <div className="space-y-2">
            <AiPrivacyNote />
            {!canRun && !doc.extracting && (
              <p className="text-xs text-muted">
                Upload a document or paste text to extract information.
              </p>
            )}
          </div>
        }
        primaryAction={{
          label: "Extract information",
          onClick: handleRun,
          disabled: !canRun,
        }}
        result={
          result && (
            <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold tracking-tight text-text">
                  Extracted information
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleDownloadCsv}
                    leftIcon={<Download className="h-4 w-4" />}
                  >
                    Download CSV
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleDownloadJson}
                    leftIcon={<Download className="h-4 w-4" />}
                  >
                    Download JSON
                  </Button>
                </div>
              </div>

              <span className="sr-only" aria-live="polite">
                {copiedRow ? "Row value copied to clipboard" : ""}
              </span>

              <div className="overflow-x-auto rounded-sm border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-2 text-muted border-b border-border">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold w-40">Field</th>
                      <th className="px-3 py-2.5 font-semibold">Value</th>
                      <th className="px-3 py-2.5 font-semibold w-20 text-right">
                        Copy
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((row) => {
                      const copyText = row.values.join(", ");
                      const isCopied = copiedRow === row.key;
                      return (
                        <tr key={row.key} className="align-top">
                          <td className="px-3 py-2.5 font-medium text-text">
                            {row.label}
                          </td>
                          <td className="px-3 py-2.5 text-text break-words">
                            {row.values.length === 0 ? (
                              <span className="text-muted">None found</span>
                            ) : row.values.length === 1 ? (
                              row.values[0]
                            ) : (
                              <ul className="list-disc pl-4 space-y-0.5">
                                {row.values.map((item, idx) => (
                                  <li key={idx}>{item}</li>
                                ))}
                              </ul>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={!copyText}
                              aria-label={`Copy ${row.label}`}
                              onClick={() => handleCopyValue(row.key, copyText)}
                            >
                              {isCopied ? (
                                <Check className="h-4 w-4 text-success" />
                              ) : (
                                <Copy className="h-4 w-4" />
                              )}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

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
