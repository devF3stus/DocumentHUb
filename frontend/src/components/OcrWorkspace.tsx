"use client";

import { useState, type ChangeEvent } from "react";
import {
  createSearchablePdf,
  exportOcrText,
  extractOcrText,
} from "@/features/ocr/api";

export function OcrWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [language, setLanguage] = useState<string>("eng");
  const [preprocess, setPreprocess] = useState<boolean>(true);

  const [running, setRunning] = useState<boolean>(false);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [editableText, setEditableText] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setError(null);
    setConfidence(null);
    setEditableText("");

    if (selected && selected.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(selected));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleRunOcr = async () => {
    if (!file) {
      setError("Please select an image or scanned PDF.");
      return;
    }
    setRunning(true);
    setError(null);

    try {
      const data = await extractOcrText(file, language, preprocess);
      setEditableText(data.full_text);
      setConfidence(data.average_confidence);
    } catch (err) {
      setError(err instanceof Error ? err.message : "OCR extraction failed.");
    } finally {
      setRunning(false);
    }
  };

  const handleExport = async (format: "txt" | "docx") => {
    if (!editableText.trim()) return;
    setError(null);
    try {
      const { blob } = await exportOcrText(editableText, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = format === "txt" ? "ocr_result.txt" : "ocr_result.docx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    }
  };

  const handleSearchablePdf = async () => {
    if (!file) return;
    setRunning(true);
    setError(null);
    try {
      const { blob } = await createSearchablePdf(file, language, preprocess);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "searchable.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Searchable PDF failed.");
    } finally {
      setRunning(false);
    }
  };

  const isLowConfidence = confidence !== null && confidence < 70;

  return (
    <section className="rounded-card border border-border bg-surface p-5 space-y-4 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold tracking-tight text-text">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-full bg-hub-ocr"
            />
            OCR Studio
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Extract &amp; review printed text from PNG, JPG, TIFF, or scanned PDFs.
          </p>
        </div>
        {confidence !== null && (
          <span
            className={`rounded-full border border-border px-2.5 py-1 text-xs font-medium ${
              isLowConfidence
                ? "bg-warning-soft text-warning"
                : "bg-success-soft text-success"
            }`}
          >
            Confidence: {confidence}%
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="file"
          accept=".png,.jpg,.jpeg,.tiff,.tif,.pdf"
          onChange={handleFileChange}
          disabled={running}
          className="block w-full text-xs text-text file:mr-3 file:rounded-sm file:border file:border-border file:bg-surface-2 file:px-3 file:py-2 file:text-xs file:font-medium file:text-text hover:file:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        />

        <div className="flex items-center gap-3">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="rounded-sm border border-border bg-surface-2 px-2.5 py-1.5 text-xs text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <option value="eng">English (eng)</option>
            <option value="fra">French (fra)</option>
            <option value="deu">German (deu)</option>
            <option value="spa">Spanish (spa)</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs text-text">
            <input
              type="checkbox"
              checked={preprocess}
              onChange={(e) => setPreprocess(e.target.checked)}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            />
            Preprocess
          </label>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleRunOcr}
          disabled={running || !file}
          className="rounded-sm bg-primary hover:bg-primary-hover disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-on-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          {running ? "Running OCR..." : "Extract Text"}
        </button>

        <button
          type="button"
          onClick={handleSearchablePdf}
          disabled={running || !file}
          className="rounded-sm border border-border bg-surface-2 hover:bg-primary-soft disabled:opacity-50 px-3 py-1.5 text-xs font-medium text-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          Searchable PDF
        </button>
      </div>

      {(previewUrl || editableText) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-sm border border-border bg-surface-2 p-3 flex items-center justify-center min-h-[140px]">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Uploaded scan preview"
                className="max-h-56 object-contain rounded-sm"
              />
            ) : (
              <p className="text-xs text-muted">
                {file ? `Selected: ${file.name}` : "No image preview"}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <textarea
              rows={7}
              value={editableText}
              onChange={(e) => setEditableText(e.target.value)}
              placeholder="Extracted text appears here for review and correction..."
              className="w-full rounded-sm border border-border bg-surface-2 p-2.5 text-xs text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleExport("txt")}
                disabled={!editableText.trim()}
                className="rounded-sm border border-border bg-surface-2 hover:bg-primary-soft disabled:opacity-50 px-3 py-1 text-xs text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                Download TXT
              </button>
              <button
                type="button"
                onClick={() => handleExport("docx")}
                disabled={!editableText.trim()}
                className="rounded-sm border border-border bg-surface-2 hover:bg-primary-soft disabled:opacity-50 px-3 py-1 text-xs text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                Download DOCX
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-sm border border-border bg-danger-soft p-2.5 text-xs text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
