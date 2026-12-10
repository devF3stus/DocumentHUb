"use client";

import { useId, useState } from "react";
import {
  PageThumbnail,
  type ThumbnailMode,
} from "@/components/shared/PdfPreview";
import { Button } from "@/components/ui/Button";
import { FieldError, HelperText, Input, Label } from "@/components/ui/FormFields";

export function formatPageRanges(pages: number[]): string {
  if (pages.length === 0) return "";
  const sorted = Array.from(new Set(pages)).sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0];
  let end = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      ranges.push(start === end ? `${start}` : `${start}-${end}`);
      start = sorted[i];
      end = sorted[i];
    }
  }
  ranges.push(start === end ? `${start}` : `${start}-${end}`);
  return ranges.join(", ");
}

export function parsePageRanges(
  input: string,
  maxPages: number
): { pages: number[]; error: string | null } {
  const trimmed = input.trim();
  if (!trimmed) return { pages: [], error: null };

  const collected = new Set<number>();
  const parts = trimmed.split(",");
  for (const rawPart of parts) {
    const token = rawPart.trim();
    if (!token) continue;

    if (token.includes("-")) {
      const bounds = token.split("-");
      if (bounds.length !== 2) {
        return { pages: [], error: `Invalid range "${token}". Use e.g. 1-3.` };
      }
      const start = Number(bounds[0].trim());
      const end = Number(bounds[1].trim());
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 1 ||
        end < start
      ) {
        return { pages: [], error: `Invalid range "${token}".` };
      }
      if (maxPages > 0 && end > maxPages) {
        return {
          pages: [],
          error: `Page ${end} doesn't exist; this PDF has ${maxPages} pages.`,
        };
      }
      for (let p = start; p <= end; p++) collected.add(p);
    } else {
      const num = Number(token);
      if (!Number.isInteger(num) || num < 1) {
        return { pages: [], error: `Invalid page number "${token}".` };
      }
      if (maxPages > 0 && num > maxPages) {
        return {
          pages: [],
          error: `Page ${num} doesn't exist; this PDF has ${maxPages} pages.`,
        };
      }
      collected.add(num);
    }
  }

  return {
    pages: Array.from(collected).sort((a, b) => a - b),
    error: null,
  };
}

export interface PageSelectorProps {
  pageCount: number;
  selectedPages: number[];
  onChange: (pages: number[]) => void;
  mode: Exclude<ThumbnailMode, "neutral">;
  previewAvailable?: boolean;
  renderPage?: (
    pageNumber: number,
    canvas: HTMLCanvasElement,
    targetWidth?: number,
    signal?: AbortSignal
  ) => Promise<void>;
  rotation?: number;
}

export function PageSelector({
  pageCount,
  selectedPages,
  onChange,
  mode,
  previewAvailable = true,
  renderPage,
  rotation = 0,
}: PageSelectorProps) {
  const inputId = useId();
  const helperId = useId();
  const errorId = useId();

  const [draftText, setDraftText] = useState<string | null>(null);
  const [rangeError, setRangeError] = useState<string | null>(null);

  const selectedSet = new Set(selectedPages);
  const displayText = draftText ?? formatPageRanges(selectedPages);

  const handleTextChange = (raw: string) => {
    setDraftText(raw);
    const parsed = parsePageRanges(raw, pageCount);
    if (parsed.error) {
      setRangeError(parsed.error);
      return;
    }
    setRangeError(null);
    onChange(parsed.pages);
  };

  const togglePage = (pageNum: number) => {
    setDraftText(null);
    setRangeError(null);
    if (selectedSet.has(pageNum)) {
      onChange(selectedPages.filter((p) => p !== pageNum));
    } else {
      onChange([...selectedPages, pageNum].sort((a, b) => a - b));
    }
  };

  const selectAll = () => {
    setDraftText(null);
    setRangeError(null);
    onChange(Array.from({ length: pageCount }, (_, i) => i + 1));
  };

  const clearAll = () => {
    setDraftText(null);
    setRangeError(null);
    onChange([]);
  };

  const invertSelection = () => {
    setDraftText(null);
    setRangeError(null);
    const next: number[] = [];
    for (let p = 1; p <= pageCount; p++) {
      if (!selectedSet.has(p)) next.push(p);
    }
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor={inputId}>Page numbers or ranges</Label>
        <Input
          id={inputId}
          value={displayText}
          onChange={(e) => handleTextChange(e.target.value)}
          onBlur={() => {
            if (!rangeError) setDraftText(null);
          }}
          placeholder="e.g. 1-3, 5, 8-10"
          hasError={Boolean(rangeError)}
          describedById={rangeError ? errorId : helperId}
        />
        {rangeError ? (
          <FieldError id={errorId}>{rangeError}</FieldError>
        ) : (
          <HelperText id={helperId}>
            Click pages below or type ranges like 1-3, 5, 8-10.
          </HelperText>
        )}
      </div>

      {pageCount > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="secondary" onClick={selectAll}>
                Select all
              </Button>
              <Button size="sm" variant="secondary" onClick={clearAll}>
                Clear
              </Button>
              <Button size="sm" variant="secondary" onClick={invertSelection}>
                Invert
              </Button>
            </div>
            <p aria-live="polite" className="text-xs font-semibold text-muted">
              {selectedPages.length} of {pageCount} pages selected
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            {Array.from({ length: pageCount }, (_, idx) => {
              const pageNum = idx + 1;
              const isSelected = selectedSet.has(pageNum);
              return (
                <PageThumbnail
                  key={pageNum}
                  pageNumber={pageNum}
                  renderPage={renderPage}
                  previewAvailable={previewAvailable}
                  selected={isSelected}
                  mode={mode}
                  rotation={isSelected && mode === "rotate" ? rotation : 0}
                  onToggle={() => togglePage(pageNum)}
                />
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
