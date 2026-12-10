"use client";

import { useEffect, useState } from "react";
import {
  classifyDocument,
  compareDocuments,
  extractInformation,
  suggestFilename,
  summarizeDocument,
} from "@/features/ai/api";

export type AiAction = "summarize" | "classify" | "extract" | "suggest-filename" | "compare";

interface AiStatus {
  provider: string;
  configured: boolean;
  model: string;
  privacy_disclosure: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function AiAssistantWorkspace({
  initialOperation = "summarize",
}: {
  initialOperation?: AiAction;
} = {}) {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [action, setAction] = useState<AiAction>(initialOperation);
  const [textA, setTextA] = useState<string>("");
  const [textB, setTextB] = useState<string>("");
  const [running, setRunning] = useState<boolean>(false);
  const [resultJson, setResultJson] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/api/v1/ai/status`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setStatus(data as AiStatus);
      })
      .catch(() => {});
  }, []);

  const handleRun = async () => {
    if (!textA.trim()) {
      setError("Please enter document text to analyze.");
      return;
    }
    if (action === "compare" && !textB.trim()) {
      setError("Please enter Document B text to compare.");
      return;
    }

    setRunning(true);
    setError(null);
    setResultJson(null);

    try {
      let body: unknown;
      if (action === "summarize") {
        body = await summarizeDocument(textA);
      } else if (action === "classify") {
        body = await classifyDocument(textA);
      } else if (action === "extract") {
        body = await extractInformation(textA);
      } else if (action === "suggest-filename") {
        body = await suggestFilename(textA);
      } else {
        body = await compareDocuments(textA, textB);
      }

      setResultJson(JSON.stringify(body, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI request failed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="rounded-card border border-border bg-surface p-5 space-y-4 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold tracking-tight text-text">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-full bg-hub-ai"
            />
            AI Document Assistant (Optional)
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Suggestions only—never required for PDF, Word, or OCR tools.
          </p>
        </div>
        {status && (
          <span className="rounded-full border border-border bg-surface-2 px-2.5 py-1 text-xs text-muted">
            {status.provider} ({status.configured ? "ready" : "no key"})
          </span>
        )}
      </div>

      {status?.privacy_disclosure && (
        <p className="rounded-sm border border-border bg-primary-soft p-2.5 text-xs text-text">
          {status.privacy_disclosure}
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["summarize", "Summarize"],
            ["classify", "Classify"],
            ["extract", "Extract Info"],
            ["suggest-filename", "Suggest Filename"],
            ["compare", "Compare 2 Docs"],
          ] as [AiAction, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setAction(key)}
            className={`rounded-sm px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
              action === key
                ? "bg-primary text-on-primary"
                : "bg-surface-2 text-text hover:bg-primary-soft"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        <textarea
          rows={4}
          value={textA}
          onChange={(e) => setTextA(e.target.value)}
          placeholder="Paste extracted document text here..."
          className="w-full rounded-sm border border-border bg-surface-2 p-2.5 text-xs text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        />

        {action === "compare" && (
          <textarea
            rows={4}
            value={textB}
            onChange={(e) => setTextB(e.target.value)}
            placeholder="Paste Document B text to compare..."
            className="w-full rounded-sm border border-border bg-surface-2 p-2.5 text-xs text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          />
        )}

        <button
          type="button"
          onClick={handleRun}
          disabled={running}
          className="w-full rounded-sm bg-primary hover:bg-primary-hover disabled:opacity-50 px-4 py-2 text-xs font-semibold text-on-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          {running ? "Analyzing..." : "Get AI Suggestion"}
        </button>
      </div>

      {resultJson && (
        <pre className="rounded-sm border border-border bg-success-soft p-3 text-xs text-success overflow-x-auto">
          {resultJson}
        </pre>
      )}

      {error && (
        <p className="rounded-sm border border-border bg-danger-soft p-2.5 text-xs text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
