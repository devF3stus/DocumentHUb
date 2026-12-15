"use client";

import { FolderOpen, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DocumentCard } from "@/components/shared/DocumentCard";
import { FileActionsSheet } from "@/components/shared/FileActionsSheet";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/Feedback";
import { Input, Select } from "@/components/ui/FormFields";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { useRecent, type RecentDoc } from "@/features/recent/RecentProvider";

type FolderCategory = "all" | "pdf" | "word" | "images" | "text" | "other";

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".tiff", ".tif"]);

function getDocCategory(doc: RecentDoc): Exclude<FolderCategory, "all"> {
  const ext = doc.extension.toLowerCase();
  if (ext === ".pdf" || doc.mime === "application/pdf") return "pdf";
  if (ext === ".docx" || ext === ".doc") return "word";
  if (IMAGE_EXTS.has(ext) || doc.mime.startsWith("image/")) return "images";
  if (ext === ".txt" || doc.mime === "text/plain") return "text";
  return "other";
}

export function FoldersClient() {
  const { recents, clear } = useRecent();
  const [category, setCategory] = useState<FolderCategory>("all");
  const [filterText, setFilterText] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [confirmClear, setConfirmClear] = useState(false);
  const [sheetDoc, setSheetDoc] = useState<RecentDoc | null>(null);

  const counts = useMemo(() => {
    const map: Record<FolderCategory, number> = {
      all: recents.length,
      pdf: 0,
      word: 0,
      images: 0,
      text: 0,
      other: 0,
    };
    for (const doc of recents) {
      map[getDocCategory(doc)] += 1;
    }
    return map;
  }, [recents]);

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const list = recents.filter((doc) => {
      if (category !== "all" && getDocCategory(doc) !== category) return false;
      if (q && !doc.name.toLowerCase().includes(q)) return false;
      return true;
    });
    if (sortBy === "oldest") {
      return [...list].sort((a, b) => a.createdAt - b.createdAt);
    }
    if (sortBy === "name") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return [...list].sort((a, b) => b.createdAt - a.createdAt);
  }, [category, filterText, recents, sortBy]);

  const chips: Array<{ id: FolderCategory; label: string }> = [
    { id: "all", label: `All ${counts.all}` },
    { id: "pdf", label: `PDF ${counts.pdf}` },
    { id: "word", label: `Word ${counts.word}` },
    { id: "images", label: `Images ${counts.images}` },
    { id: "text", label: `Text ${counts.text}` },
    { id: "other", label: `Other ${counts.other}` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-text">
            Folders
          </h1>
          <p className="text-xs text-muted">
            This list stays on this device. Your files themselves aren&apos;t
            saved.{" "}
            <Link
              href="/settings"
              className="font-semibold text-primary hover:underline"
            >
              Manage in Settings
            </Link>
          </p>
        </div>

        {recents.length > 0 && !confirmClear && (
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Trash2 className="h-4 w-4" />}
            onClick={() => setConfirmClear(true)}
          >
            Clear all
          </Button>
        )}
      </div>

      {confirmClear && (
        <StatusBanner
          variant="warning"
          title="Clear all recent documents?"
          message="This removes every item from your list and clears in-memory files."
          extra={
            <div className="flex gap-2 pt-1">
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  clear();
                  setConfirmClear(false);
                }}
              >
                Clear all
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setConfirmClear(false)}
              >
                Cancel
              </Button>
            </div>
          }
        />
      )}

      {recents.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" />}
          title="No documents yet"
          message="Files you process or import will be organized here by type."
          actions={[
            { label: "Scan", href: "/ocr/scan", variant: "primary" },
            { label: "Go to Home", href: "/", variant: "secondary" },
          ]}
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {chips.map((c) => (
              <Chip
                key={c.id}
                selected={category === c.id}
                onClick={() => setCategory(c.id)}
              >
                {c.label}
              </Chip>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
              />
              <Input
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter by filename…"
                aria-label="Filter documents by filename"
                className="pl-9"
              />
            </div>
            <Select
              aria-label="Sort documents"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="sm:w-40"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="name">Name</option>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="h-6 w-6" />}
              title="No matching documents"
              message="Try clearing your filter or switching category."
              actions={[
                {
                  label: "Show all",
                  onClick: () => {
                    setCategory("all");
                    setFilterText("");
                  },
                  variant: "secondary",
                },
              ]}
            />
          ) : (
            <div className="space-y-2.5">
              {filtered.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  doc={doc}
                  onUseInTool={(picked) => setSheetDoc(picked)}
                />
              ))}
            </div>
          )}
        </>
      )}

      <FileActionsSheet
        open={Boolean(sheetDoc)}
        recentDoc={sheetDoc}
        title="What do you want to do with this file?"
        onClose={() => setSheetDoc(null)}
      />
    </div>
  );
}
