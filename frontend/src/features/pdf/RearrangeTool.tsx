"use client";

import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { PageThumbnail, usePdfDocument } from "@/components/shared/PdfPreview";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { Button } from "@/components/ui/Button";
import { Disclosure } from "@/components/ui/Disclosure";
import { IconButton } from "@/components/ui/IconButton";
import { Input, Label } from "@/components/ui/FormFields";
import { rearrangePdfPages } from "@/features/pdf/api";
import { useLoadPendingFiles } from "@/features/pdf/usePendingPdfFiles";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { useToolRun } from "@/lib/useToolRun";

export function RearrangeTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [order, setOrder] = useState<number[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [password, setPassword] = useState("");
  const { status, progress, result, error, run, reset } = useToolRun();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  useLoadPendingFiles(tool, handlePending);

  const file = files[0] ?? null;
  const pdf = usePdfDocument(file);

  useEffect(() => {
    if (pdf.pageCount > 0) {
      const id = requestAnimationFrame(() =>
        setOrder(Array.from({ length: pdf.pageCount }, (_, i) => i + 1))
      );
      return () => cancelAnimationFrame(id);
    }
  }, [pdf.pageCount]);

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
    reset();
  };

  const handleDropOn = (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) return;
    const next = [...order];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(targetIndex, 0, moved);
    setOrder(next);
    setDragIndex(null);
    reset();
  };

  const isChanged = order.some((pageNum, idx) => pageNum !== idx + 1);
  const canRun = Boolean(file) && order.length > 0 && isChanged;

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <FileDropzone
          label="PDF to rearrange"
          value={files}
          onChange={(next) => {
            setFiles(next);
            setOrder([]);
            reset();
          }}
          accept={tool.accepts}
        />
      }
      options={
        file && order.length > 0 ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setOrder([...order].reverse());
                    reset();
                  }}
                >
                  Reverse order
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setOrder(
                      Array.from({ length: pdf.pageCount }, (_, i) => i + 1)
                    );
                    reset();
                  }}
                >
                  Reset
                </Button>
              </div>
              <p className="text-xs text-muted">
                {isChanged ? "Custom order ready" : "Order unchanged"}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
              {order.map((origPage, idx) => (
                <div
                  key={`${origPage}-${idx}`}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOn(idx)}
                  className="space-y-1.5"
                >
                  <PageThumbnail
                    pageNumber={origPage}
                    renderPage={pdf.renderPage}
                    previewAvailable={pdf.status === "ready"}
                    badgeText={`#${idx + 1}`}
                  />
                  <div className="flex items-center justify-center gap-1">
                    <IconButton
                      aria-label={`Move page ${origPage} earlier`}
                      size="sm"
                      variant="secondary"
                      disabled={idx === 0}
                      onClick={() => moveItem(idx, -1)}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      aria-label={`Move page ${origPage} later`}
                      size="sm"
                      variant="secondary"
                      disabled={idx === order.length - 1}
                      onClick={() => moveItem(idx, 1)}
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                </div>
              ))}
            </div>

            <Disclosure title="Encrypted PDF?">
              <div className="space-y-1.5">
                <Label htmlFor="rearrange-password">Current password (optional)</Label>
                <Input
                  id="rearrange-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </Disclosure>
          </div>
        ) : undefined
      }
      primaryAction={{
        label: !file
          ? "Select a PDF first"
          : !isChanged
          ? "Order unchanged"
          : "Save New Order",
        disabled: !canRun,
        onClick: () => {
          if (!file) return;
          void run(({ signal }) =>
            rearrangePdfPages(file, order.join(","), password || undefined, signal)
          );
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your rearranged PDF is ready"
            filename={getOutputFilename(files, tool, result.filename, "pdf")}
            blob={result.blob}
            onStartOver={() => {
              setFiles([]);
              setOrder([]);
              setPassword("");
              reset();
            }}
          />
        ) : undefined
      }
    />
  );
}
