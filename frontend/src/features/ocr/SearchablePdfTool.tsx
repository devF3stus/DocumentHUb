"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { Disclosure } from "@/components/ui/Disclosure";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Toggle } from "@/components/ui/Toggle";
import { LanguageSelect } from "@/features/ocr/LanguageSelect";
import { createSearchablePdf } from "@/features/ocr/api";
import { getOutputFilename } from "@/lib/files";
import { normalizeImageOrientation } from "@/lib/imageOrientation";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

export function SearchablePdfTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [language, setLanguage] = useState("eng");
  const [preprocess, setPreprocess] = useState(true);
  const { status, progress, result, error, run, reset } = useToolRun();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  usePendingToolFiles(tool, handlePending);

  const file = files[0] ?? null;

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <div className="space-y-3">
          <p className="text-xs text-muted">
            Turns a scan or photo into a PDF where you can search, select, and
            copy the text.
          </p>
          <FileDropzone
            label="Scanned image or PDF"
            value={files}
            onChange={(next) => {
              setFiles(next);
              reset();
            }}
            accept={tool.accepts}
            allowCamera
          />
          <StatusBanner
            variant="info"
            message="Want to check and correct the text first?"
            extra={
              <Link
                href="/ocr/scan"
                className="inline-block text-xs font-semibold text-primary hover:underline"
              >
                Use Scan &amp; Extract Text &rarr;
              </Link>
            }
          />
        </div>
      }
      options={
        file ? (
          <div className="space-y-4">
            <LanguageSelect
              value={language}
              onChange={(val) => {
                setLanguage(val);
                reset();
              }}
            />
            <Disclosure title="Advanced">
              <Toggle
                id="searchable-pdf-preprocess"
                checked={preprocess}
                onChange={(val) => {
                  setPreprocess(val);
                  reset();
                }}
                label="Improve image before reading text"
                description="Straightens, sharpens, and cleans up the image. Turn off if results look worse."
              />
            </Disclosure>
          </div>
        ) : undefined
      }
      primaryAction={{
        label: file ? "Create searchable PDF" : "Select a scan or PDF first",
        disabled: !file,
        onClick: () => {
          if (!file) return;
          void run(async ({ signal }) => {
            const normalized = await normalizeImageOrientation(file);
            return createSearchablePdf(normalized, language, preprocess, signal);
          });
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your searchable PDF is ready"
            filename={getOutputFilename(
              files,
              tool,
              result.filename,
              "pdf"
            ).replace(/\.pdf$/, "-searchable.pdf")}
            blob={result.blob}
            onStartOver={() => {
              setFiles([]);
              reset();
            }}
          />
        ) : undefined
      }
    />
  );
}
