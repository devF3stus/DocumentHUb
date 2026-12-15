"use client";

import { ArrowRight, Download, FileText, Trash2 } from "lucide-react";
import { useEffect } from "react";
import { ImageThumbnail } from "@/components/shared/ImageThumbnail";
import { PageThumbnail, usePdfDocument } from "@/components/shared/PdfPreview";
import { Badge } from "@/components/ui/Badge";
import { Menu } from "@/components/ui/Menu";
import { useRecent, type RecentDoc } from "@/features/recent/RecentProvider";
import { fileTypeLabel, formatBytes } from "@/lib/files";

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg"]);

function formatRecentDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export interface DocumentCardProps {
  doc: RecentDoc;
  onUseInTool: (doc: RecentDoc) => void;
}

export function DocumentCard({ doc, onUseInTool }: DocumentCardProps) {
  const { getFile, setPageCount, remove } = useRecent();
  const file = doc.hasFile ? getFile(doc.id) : null;

  const isPdf = doc.extension === ".pdf" || doc.mime === "application/pdf";
  const isImage =
    IMAGE_EXTS.has(doc.extension) ||
    (doc.mime.startsWith("image/") && doc.extension !== ".tif" && doc.extension !== ".tiff");

  const pdf = usePdfDocument(
    isPdf && file && doc.pageCount === undefined ? file : null
  );

  useEffect(() => {
    if (
      isPdf &&
      doc.pageCount === undefined &&
      pdf.status === "ready" &&
      pdf.pageCount > 0
    ) {
      setPageCount(doc.id, pdf.pageCount);
    }
  }, [doc.id, doc.pageCount, isPdf, pdf.pageCount, pdf.status, setPageCount]);

  const handleDownload = () => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = doc.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const metaParts: string[] = [formatRecentDate(doc.createdAt)];
  if (doc.pageCount) {
    metaParts.push(
      `${doc.pageCount} ${doc.pageCount === 1 ? "page" : "pages"}`
    );
  }
  metaParts.push(formatBytes(doc.size));
  if (doc.sourceLabel) {
    metaParts.push(`from ${doc.sourceLabel}`);
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface p-3.5 shadow-card">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border bg-surface-2">
          {file && isImage ? (
            <ImageThumbnail file={file} alt={doc.name} />
          ) : file && isPdf && pdf.status === "ready" ? (
            <PageThumbnail pageNumber={1} renderPage={pdf.renderPage} />
          ) : (
            <div className="flex flex-col items-center justify-center text-muted">
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span className="text-[9px] font-bold uppercase">
                {fileTypeLabel(doc.name, doc.mime)}
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p
              title={doc.name}
              className="text-sm font-bold tracking-tight text-text truncate"
            >
              {doc.name}
            </p>
            {!doc.hasFile && (
              <button
                type="button"
                onClick={() => onUseInTool(doc)}
                className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Badge variant="warning">Re-upload to use</Badge>
              </button>
            )}
          </div>
          <p className="text-xs text-muted truncate">{metaParts.join(" · ")}</p>
        </div>
      </div>

      <Menu
        triggerLabel={`Actions for ${doc.name}`}
        items={[
          {
            id: "use",
            label: "Use in another tool…",
            icon: <ArrowRight className="h-4 w-4" />,
            onSelect: () => onUseInTool(doc),
          },
          ...(file
            ? [
                {
                  id: "download",
                  label: "Download",
                  icon: <Download className="h-4 w-4" />,
                  onSelect: handleDownload,
                },
              ]
            : []),
          {
            id: "remove",
            label: "Remove from list",
            icon: <Trash2 className="h-4 w-4" />,
            danger: true,
            onSelect: () => remove(doc.id),
          },
        ]}
      />
    </div>
  );
}
