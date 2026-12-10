"use client";

import { useCallback, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { ToolPage } from "@/components/shared/ToolPage";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Input, Label } from "@/components/ui/FormFields";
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
  suggestFilename,
  type FilenameSuggestionResult,
} from "@/features/ai/api";
import { getExtension } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

function normalizeSuggestedFilename(
  raw: string,
  originalFile: File | null
): string {
  const cleaned = raw
    .trim()
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);

  const originalExt = originalFile ? getExtension(originalFile.name) : ".txt";
  const ext = originalExt || ".txt";
  const base = cleaned.replace(/\.[^.]+$/, "") || "document";
  return `${base}${ext}`;
}

export function SuggestFilenameTool({ tool }: { tool: Tool }) {
  const [doc, setDoc] = useState<AiDocumentState>(createEmptyAiDocumentState);
  const [preloadFile, setPreloadFile] = useState<File | null>(null);
  const [editedName, setEditedName] = useState("");
  const [copied, setCopied] = useState(false);

  const { status, progress, result, error, run, reset } =
    useToolRun<FilenameSuggestionResult>();

  const handlePending = useCallback((loaded: File[]) => {
    const first = loaded[0];
    if (first) setPreloadFile(first);
  }, []);
  usePendingToolFiles(tool, handlePending);

  const handleDocChange = (
    updater: (prev: AiDocumentState) => AiDocumentState
  ) => {
    setDoc(updater);
    if (result) {
      reset();
      setEditedName("");
    }
  };

  const handleRun = async () => {
    const res = await run(({ signal }) =>
      suggestFilename(doc.text, doc.file?.name ?? "", signal)
    );
    if (res) {
      setEditedName(
        normalizeSuggestedFilename(res.suggested_filename, doc.file)
      );
    }
  };

  const handleStartOver = () => {
    setDoc(createEmptyAiDocumentState());
    setPreloadFile(null);
    setEditedName("");
    reset();
  };

  const handleCopyName = async () => {
    if (!editedName.trim()) return;
    try {
      await navigator.clipboard.writeText(editedName.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable
    }
  };

  const handleDownloadWithName = () => {
    const finalName = normalizeSuggestedFilename(editedName, doc.file);
    const blob = doc.file
      ? doc.file
      : new Blob([doc.text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = finalName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const suggestions = result
    ? Array.from(
        new Set(
          [result.suggested_filename, ...result.alternatives]
            .filter(Boolean)
            .map((name) => normalizeSuggestedFilename(name, doc.file))
        )
      )
    : [];

  const canRun = isAiDocumentReady(doc);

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
          <AiTextOrFileInput
            idPrefix="ai-suggest-filename"
            state={doc}
            onChange={handleDocChange}
            accepts={tool.accepts}
            preloadFile={preloadFile}
            placeholder="Paste document text to get clean filename ideas..."
          />
        }
        options={
          <div className="space-y-2">
            <AiPrivacyNote />
            {!canRun && !doc.extracting && (
              <p className="text-xs text-muted">
                Upload a document or paste text to suggest a filename.
              </p>
            )}
          </div>
        }
        primaryAction={{
          label: "Suggest filename",
          onClick: handleRun,
          disabled: !canRun,
        }}
        result={
          result && (
            <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
              {suggestions.length > 1 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted">Suggestions</p>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((name) => (
                      <Chip
                        key={name}
                        selected={editedName === name}
                        onClick={() => setEditedName(name)}
                      >
                        {name}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="suggested-filename-input">
                  Filename (editable)
                </Label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1">
                    <Input
                      id="suggested-filename-input"
                      value={editedName}
                      onChange={(e) => setEditedName(e.target.value)}
                    />
                  </div>
                  <Button
                    variant="secondary"
                    onClick={handleCopyName}
                    leftIcon={
                      copied ? (
                        <Check className="h-4 w-4 text-success" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )
                    }
                  >
                    {copied ? "Copied" : "Copy name"}
                  </Button>
                </div>
                <span className="sr-only" aria-live="polite">
                  {copied ? "Filename copied to clipboard" : ""}
                </span>
              </div>

              <Button
                variant="primary"
                fullWidth
                disabled={!editedName.trim()}
                onClick={handleDownloadWithName}
                leftIcon={<Download className="h-4 w-4" />}
              >
                Download file with this name
              </Button>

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
