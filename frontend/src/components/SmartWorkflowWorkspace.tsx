"use client";

import { useState, type ChangeEvent } from "react";
import {
  analyzeWorkflowDocuments,
  downloadWorkflowResult,
  getWorkflowJobStatus,
  startWorkflowBuild,
  type WorkflowDocItem,
} from "@/features/workflows/api";

export function SmartWorkflowWorkspace() {
  const [files, setFiles] = useState<File[]>([]);
  const [useAi, setUseAi] = useState<boolean>(true);
  const [workflowId, setWorkflowId] = useState<string | null>(null);
  const [docs, setDocs] = useState<WorkflowDocItem[]>([]);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [outputName, setOutputName] = useState<string>("document_bundle.pdf");

  const [busy, setBusy] = useState<boolean>(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFiles(e.target.files ? Array.from(e.target.files) : []);
    setWorkflowId(null);
    setDocs([]);
    setAiNote(null);
    setProgress(null);
    setStatusMsg(null);
    setError(null);
  };

  const handleAnalyze = async () => {
    if (files.length < 2) {
      setError("Please select at least 2 files for a Smart Workflow.");
      return;
    }
    setBusy(true);
    setError(null);
    setStatusMsg(null);

    try {
      const data = await analyzeWorkflowDocuments(files, useAi);
      setWorkflowId(data.workflow_id);
      setDocs(data.documents);
      setAiNote(data.ai_note);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Workflow analysis failed.");
    } finally {
      setBusy(false);
    }
  };

  const moveDoc = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= docs.length) return;
    const copy = [...docs];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setDocs(copy);
  };

  const handleBuild = async () => {
    if (!workflowId || docs.length < 2) return;
    setBusy(true);
    setError(null);
    setProgress(0);
    setStatusMsg("Starting background merge...");

    try {
      const buildBody = await startWorkflowBuild(
        workflowId,
        docs.map((d) => d.id),
        outputName
      );

      const jobId: string = buildBody.job_id;
      let done = false;
      while (!done) {
        await new Promise((r) => setTimeout(r, 400));
        const st = await getWorkflowJobStatus(jobId);
        setProgress(st.progress ?? 0);
        if (st.status === "completed") {
          done = true;
          const { blob, filename } = await downloadWorkflowResult(
            jobId,
            st.output_filename ?? outputName
          );
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          setStatusMsg("Bundle ready and downloaded!");
        } else if (st.status === "failed") {
          throw new Error(st.error ?? "Background job failed.");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Workflow build failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-card border border-border bg-surface p-5 space-y-4 shadow-card">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-bold tracking-tight text-text">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-full bg-hub-workflow"
          />
          Smart Document Workflows
        </h2>
        <p className="text-xs text-muted mt-0.5">
          Upload mixed files (PDF, DOCX, PNG, JPG, TXT), review optional AI
          categories &amp; order, adjust manually, and merge into one PDF.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          multiple
          accept=".pdf,.docx,.png,.jpg,.jpeg,.txt"
          onChange={handleFileChange}
          disabled={busy}
          className="block flex-1 text-xs text-text file:mr-3 file:rounded-sm file:border file:border-border file:bg-surface-2 file:px-3 file:py-2 file:text-xs file:font-medium file:text-text hover:file:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        />
        <label className="flex items-center gap-1.5 text-xs text-text">
          <input
            type="checkbox"
            checked={useAi}
            onChange={(e) => setUseAi(e.target.checked)}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          />
          Use AI Suggestions
        </label>
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={busy || files.length < 2}
          className="rounded-sm bg-primary hover:bg-primary-hover disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-on-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          Analyze Files
        </button>
      </div>

      {aiNote && <p className="text-xs text-primary">{aiNote}</p>}

      {docs.length > 0 && (
        <div className="space-y-2">
          {docs.map((doc, idx) => (
            <div
              key={doc.id}
              className="flex items-center justify-between gap-2 rounded-sm border border-border bg-surface-2 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <p className="font-medium text-text truncate">
                  {idx + 1}. {doc.original_filename}
                </p>
                <p className="text-muted truncate">
                  Category: {doc.category} &middot; Suggested:{" "}
                  {doc.suggested_filename}
                </p>
              </div>
              <div className="flex gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => moveDoc(idx, -1)}
                  disabled={idx === 0 || busy}
                  className="rounded-sm border border-border bg-surface hover:bg-primary-soft disabled:opacity-40 px-2 py-1 text-xs text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                >
                  Up
                </button>
                <button
                  type="button"
                  onClick={() => moveDoc(idx, 1)}
                  disabled={idx === docs.length - 1 || busy}
                  className="rounded-sm border border-border bg-surface hover:bg-primary-soft disabled:opacity-40 px-2 py-1 text-xs text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                >
                  Down
                </button>
              </div>
            </div>
          ))}

          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={outputName}
              onChange={(e) => setOutputName(e.target.value)}
              className="flex-1 rounded-sm border border-border bg-surface-2 px-3 py-1.5 text-xs text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              placeholder="document_bundle.pdf"
            />
            <button
              type="button"
              onClick={handleBuild}
              disabled={busy}
              className="rounded-sm bg-primary hover:bg-primary-hover disabled:opacity-50 px-4 py-1.5 text-xs font-semibold text-on-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              {busy ? "Building..." : "Build Combined PDF"}
            </button>
          </div>
        </div>
      )}

      {progress !== null && (
        <p className="text-xs text-muted">Progress: {progress}%</p>
      )}
      {statusMsg && (
        <p className="rounded-sm border border-border bg-success-soft p-2.5 text-xs text-success">
          {statusMsg}
        </p>
      )}
      {error && (
        <p className="rounded-sm border border-border bg-danger-soft p-2.5 text-xs text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
