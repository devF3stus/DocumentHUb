"use client";

import {
  FileImage,
  FileSearch,
  FileText,
  FileType,
  ScanLine,
  Sparkles,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { FileActionsSheet } from "@/components/shared/FileActionsSheet";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/FormFields";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { imagesToPdf, txtToPdf } from "@/features/convert/api";
import { createSearchablePdf, exportOcrText } from "@/features/ocr/api";
import {
  getScanDefaultStem,
  isImagePdfCompatible,
} from "@/features/ocr/imageUtils";
import { getOutputFilename } from "@/lib/files";
import { useAiStatus } from "@/lib/hooks/useAiStatus";
import { useToolRun, type BlobToolResult } from "@/lib/useToolRun";

export type ScanExportFormat =
  | "docx"
  | "pdf-text"
  | "txt"
  | "searchable-pdf"
  | "photos-pdf";

const EXPORT_FORMAT_STORAGE_KEY = "dochub-scan-export-format";

const VALID_FORMATS = new Set<ScanExportFormat>([
  "docx",
  "pdf-text",
  "txt",
  "searchable-pdf",
  "photos-pdf",
]);

function deriveDefaultTitle(combinedText: string): string {
  const firstLine = combinedText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean);
  if (!firstLine) return "Scanned document";
  return firstLine.slice(0, 60);
}

export interface ScanExportStepProps {
  isSinglePdf: boolean;
  sourceFiles: File[];
  combinedText: string;
  language: string;
  preprocess: boolean;
  onBack: () => void;
  onScanAnother: () => void;
  onExportSuccess?: () => void;
}

export function ScanExportStep({
  isSinglePdf,
  sourceFiles,
  combinedText,
  language,
  preprocess,
  onBack,
  onScanAnother,
  onExportSuccess,
}: ScanExportStepProps) {
  const [format, setFormat] = useState<ScanExportFormat>(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(
        EXPORT_FORMAT_STORAGE_KEY
      ) as ScanExportFormat | null;
      if (saved && VALID_FORMATS.has(saved)) {
        if (isSinglePdf && saved === "photos-pdf") return "docx";
        return saved;
      }
    }
    return "docx";
  });

  const [docTitle, setDocTitle] = useState(() =>
    deriveDefaultTitle(combinedText)
  );
  const [aiSheetOpen, setAiSheetOpen] = useState(false);
  const [aiTextFile, setAiTextFile] = useState<File | null>(null);
  const aiStatus = useAiStatus();
  const exportRun = useToolRun<BlobToolResult>();

  const canAskAi =
    aiStatus.available && !aiStatus.quotaExhausted && combinedText.trim().length > 0;
  const isMockAi = aiStatus.provider.toLowerCase() === "mock";

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(EXPORT_FORMAT_STORAGE_KEY, format);
    }
  }, [format]);

  useEffect(() => {
    if (exportRun.result) {
      onExportSuccess?.();
    }
  }, [exportRun.result, onExportSuccess]);

  const allImagesPdfCompatible =
    isSinglePdf || sourceFiles.every(isImagePdfCompatible);

  const handleSelectFormat = (next: ScanExportFormat) => {
    setFormat(next);
    exportRun.reset();
  };

  const handleExport = async () => {
    if (format === "docx") {
      await exportRun.run(({ signal }) =>
        exportOcrText(
          combinedText,
          "docx",
          docTitle.trim() || undefined,
          signal
        )
      );
      return;
    }

    if (format === "txt") {
      await exportRun.run(({ signal }) =>
        exportOcrText(combinedText, "txt", undefined, signal)
      );
      return;
    }

    if (format === "pdf-text") {
      const txtFile = new File([combinedText], "scan.txt", {
        type: "text/plain;charset=utf-8",
      });
      await exportRun.run(({ signal }) => txtToPdf(txtFile, signal));
      return;
    }

    if (format === "photos-pdf") {
      await exportRun.run(({ signal }) => imagesToPdf(sourceFiles, signal));
      return;
    }

    // searchable-pdf
    await exportRun.run(async ({ signal }) => {
      if (isSinglePdf && sourceFiles[0]) {
        return createSearchablePdf(
          sourceFiles[0],
          language,
          preprocess,
          signal
        );
      }
      const combinedPdf = await imagesToPdf(sourceFiles, signal);
      const pdfFile = new File([combinedPdf.blob], "scan-pages.pdf", {
        type: "application/pdf",
      });
      return createSearchablePdf(pdfFile, language, preprocess, signal);
    });
  };

  const nameBaseFile = new File(
    [],
    `${docTitle.trim() || getScanDefaultStem()}.txt`
  );

  const ext =
    format === "docx" ? "docx" : format === "txt" ? "txt" : "pdf";
  const toolIdForName =
    format === "searchable-pdf" ? "ocr-searchable-pdf" : "ocr-export";

  const options: Array<{
    id: ScanExportFormat;
    title: string;
    description: string;
    icon: ReactNode;
    disabled?: boolean;
    disabledReason?: string;
    hidden?: boolean;
  }> = [
    {
      id: "docx",
      title: "Word document (.docx)",
      description: "Editable Word document containing your reviewed text.",
      icon: <FileText className="h-5 w-5" />,
    },
    {
      id: "pdf-text",
      title: "PDF with your text (.pdf)",
      description: "A clean PDF of your corrected text.",
      icon: <FileType className="h-5 w-5" />,
    },
    {
      id: "txt",
      title: "Text file (.txt)",
      description: "Plain text file containing your reviewed text.",
      icon: <ScanLine className="h-5 w-5" />,
    },
    {
      id: "searchable-pdf",
      title: "Searchable PDF (looks like the original)",
      description:
        "Keeps your photos; text becomes searchable. Your edits aren't included.",
      icon: <FileSearch className="h-5 w-5" />,
      disabled: !allImagesPdfCompatible,
      disabledReason: !allImagesPdfCompatible
        ? "Requires PNG or JPG pages (TIFF is not supported for PDF combining)."
        : undefined,
    },
    {
      id: "photos-pdf",
      title: "Photos as PDF (no text)",
      description: "Just your scanned pages in one PDF.",
      icon: <FileImage className="h-5 w-5" />,
      hidden: isSinglePdf,
      disabled: !allImagesPdfCompatible,
      disabledReason: !allImagesPdfCompatible
        ? "Requires PNG or JPG pages (TIFF is not supported for PDF combining)."
        : undefined,
    },
  ];

  const isSelectedDisabled = Boolean(
    options.find((o) => o.id === format)?.disabled
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {options
          .filter((opt) => !opt.hidden)
          .map((opt) => {
            const selected = format === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={opt.disabled}
                onClick={() => handleSelectFormat(opt.id)}
                className={`flex flex-col items-start gap-2 rounded-card border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:cursor-not-allowed ${
                  selected
                    ? "border-primary bg-primary-soft"
                    : "border-border bg-surface hover:border-primary"
                }`}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-sm bg-hub-ocr-soft text-hub-ocr">
                  {opt.icon}
                </span>
                <p className="text-sm font-bold text-text">{opt.title}</p>
                <p className="text-xs text-muted leading-relaxed">
                  {opt.description}
                </p>
                {opt.disabledReason && (
                  <p className="text-xs text-warning">{opt.disabledReason}</p>
                )}
              </button>
            );
          })}
      </div>

      {format === "docx" && (
        <div className="rounded-card border border-border bg-surface p-4 shadow-card space-y-1.5">
          <Label htmlFor="scan-export-title">Document title (optional)</Label>
          <Input
            id="scan-export-title"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            placeholder="Scanned document"
          />
        </div>
      )}

      {exportRun.error && (
        <StatusBanner variant="danger" message={exportRun.error} />
      )}

      {exportRun.status === "processing" && (
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <ProgressBar label="Creating your file..." />
        </div>
      )}

      {exportRun.result && (
        <div className="space-y-2">
          <ResultPanel
            title="Your file is ready"
            blob={exportRun.result.blob}
            filename={getOutputFilename(
              [nameBaseFile],
              { id: toolIdForName },
              exportRun.result.filename,
              ext
            )}
            onStartOver={onScanAnother}
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => exportRun.reset()}
          >
            Export in another format
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" onClick={onBack}>
          Back to review
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" onClick={onScanAnother}>
            Scan another document
          </Button>
          <Button
            variant="primary"
            disabled={isSelectedDisabled}
            loading={exportRun.status === "processing"}
            onClick={() => void handleExport()}
          >
            Export{" "}
            {format === "docx"
              ? "Word (.docx)"
              : format === "txt"
              ? "Text (.txt)"
              : "PDF"}
          </Button>
        </div>
      </div>

      {canAskAi && (
        <div className="rounded-card border border-border bg-surface p-4 shadow-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-text">
                Ask AI about this text
              </p>
              {isMockAi && <Badge variant="warning">Demo</Badge>}
            </div>
            <p className="text-xs text-muted">
              Your text is sent to the AI provider only after you press the
              button on the next page.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Sparkles className="h-4 w-4" />}
            onClick={() => {
              const txtName = getOutputFilename(
                [nameBaseFile],
                { id: "ocr-export" },
                "scan.txt",
                "txt"
              );
              setAiTextFile(
                new File([combinedText], txtName, {
                  type: "text/plain;charset=utf-8",
                })
              );
              setAiSheetOpen(true);
            }}
          >
            Ask AI about this text
          </Button>
        </div>
      )}

      <FileActionsSheet
        open={aiSheetOpen}
        file={aiTextFile}
        onlyHubs={["ai"]}
        title="Ask AI about this text"
        onClose={() => setAiSheetOpen(false)}
      />
    </div>
  );
}
