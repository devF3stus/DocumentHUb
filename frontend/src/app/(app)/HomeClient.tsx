"use client";

import { FileUp, FolderOpen, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { HubTile } from "@/components/shared/HubTile";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { ToolCard } from "@/components/shared/ToolCard";
import { HUB_TINT_CLASSES, ToolIcon } from "@/components/shared/ToolIcon";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/Feedback";
import { Select } from "@/components/ui/FormFields";
import { IconButton } from "@/components/ui/IconButton";
import { fileTypeLabel, formatBytes } from "@/lib/files";
import { useAiStatus } from "@/lib/hooks/useAiStatus";
import { usePendingFiles } from "@/lib/pendingFiles";
import {
  HUBS,
  TOOLS,
  getHub,
  getToolsForFile,
  searchTools,
} from "@/lib/tools";

const ALL_ACCEPT = Array.from(
  new Set(TOOLS.flatMap((t) => [...t.accepts.extensions, ...t.accepts.mimeTypes]))
).join(",");

export function HomeClient() {
  const router = useRouter();
  const aiStatus = useAiStatus();
  const { setPendingFiles } = usePendingFiles();

  // Search combobox state
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  // Import File sheet state
  const importInputRef = useRef<HTMLInputElement>(null);
  const importTileRef = useRef<HTMLButtonElement>(null);
  const sheetCloseRef = useRef<HTMLButtonElement>(null);
  const [importedFiles, setImportedFiles] = useState<File[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Recent docs sort (Phase 9 will populate real items)
  const [sortBy, setSortBy] = useState("newest");

  const results = useMemo(() => searchTools(query).slice(0, 8), [query]);
  const hasQuery = query.trim().length > 0;
  const aiUnavailable =
    !aiStatus.loading && (!aiStatus.available || aiStatus.quotaExhausted);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (!sheetOpen) return;
    const id = requestAnimationFrame(() => sheetCloseRef.current?.focus());
    const handleKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setSheetOpen(false);
        importTileRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("keydown", handleKey);
    };
  }, [sheetOpen]);

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!hasQuery) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSearchOpen(true);
      setActiveIndex((prev) => (results.length === 0 ? -1 : (prev + 1) % results.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSearchOpen(true);
      setActiveIndex((prev) =>
        results.length === 0 ? -1 : (prev - 1 + results.length) % results.length
      );
    } else if (e.key === "Enter" && activeIndex >= 0 && results[activeIndex]) {
      e.preventDefault();
      setSearchOpen(false);
      router.push(results[activeIndex].route);
    } else if (e.key === "Escape") {
      setSearchOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleImportChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (picked.length === 0) return;
    setImportedFiles(picked);
    setPendingFiles(picked);
    setSheetOpen(true);
  };

  const primaryImported = importedFiles[0];
  const matchedGroups = useMemo(
    () => (primaryImported ? getToolsForFile(primaryImported) : []),
    [primaryImported]
  );

  return (
    <div className="space-y-8">
      {/* 1. Search Bar (Combobox) */}
      <div ref={searchBoxRef} className="relative">
        <div className="relative flex items-center">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 h-5 w-5 text-muted"
          />
          <input
            type="text"
            role="combobox"
            aria-label="Search tools"
            aria-expanded={searchOpen && hasQuery}
            aria-controls={listboxId}
            aria-activedescendant={
              activeIndex >= 0 && results[activeIndex]
                ? `search-option-${results[activeIndex].id}`
                : undefined
            }
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(true);
              setActiveIndex(-1);
            }}
            onFocus={() => {
              if (hasQuery) setSearchOpen(true);
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search tools, e.g. compress, merge, scan…"
            className="min-h-12 w-full rounded-xl border border-border bg-surface pl-11 pr-4 text-sm text-text placeholder:text-muted shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          />
        </div>

        {searchOpen && hasQuery && (
          <div
            id={listboxId}
            role="listbox"
            className="absolute inset-x-0 z-30 mt-2 max-h-80 overflow-y-auto rounded-md border border-border bg-surface p-1.5 shadow-float"
          >
            {results.length > 0 ? (
              results.map((tool, idx) => {
                const hub = getHub(tool.hub);
                const tint = HUB_TINT_CLASSES[tool.hub];
                const isSelected = idx === activeIndex;
                return (
                  <Link
                    key={tool.id}
                    id={`search-option-${tool.id}`}
                    role="option"
                    aria-selected={isSelected}
                    href={tool.route}
                    onClick={() => setSearchOpen(false)}
                    className={`flex min-h-11 items-center justify-between gap-3 rounded-sm px-3 py-2 text-sm transition-colors ${
                      isSelected
                        ? "bg-primary-soft text-primary"
                        : "text-text hover:bg-surface-2"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${tint.soft} ${tint.text}`}
                      >
                        <ToolIcon name={tool.icon} className="h-4 w-4" />
                      </span>
                      <span className="font-semibold truncate">{tool.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {tool.requiresAi && aiUnavailable && (
                        <Badge variant="warning">Unavailable</Badge>
                      )}
                      {hub && (
                        <span className="text-xs text-muted">{hub.name}</span>
                      )}
                    </div>
                  </Link>
                );
              })
            ) : (
              <div className="p-3 text-xs text-muted flex flex-wrap items-center justify-between gap-2">
                <span>No tools match &ldquo;{query.trim()}&rdquo;.</span>
                <Link
                  href="/tools"
                  onClick={() => setSearchOpen(false)}
                  className="font-semibold text-primary hover:underline"
                >
                  Browse all tools
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Greeting */}
      <section className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-text">
          Good to see you.
        </h1>
        <p className="text-2xl sm:text-3xl font-bold tracking-tight text-muted">
          What are we filing today?
        </p>
      </section>

      {/* 3. Quick Actions (5 Hubs + Import File) */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Quick actions
        </h2>
        <div className="grid grid-cols-3 gap-3 lg:grid-cols-6">
          {HUBS.map((hub) => {
            const isAiUnavailable = hub.id === "ai" && aiUnavailable;
            if (isAiUnavailable) {
              return (
                <Link
                  key={hub.id}
                  href={hub.route}
                  className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                >
                  <HubTile
                    hub={hub}
                    disabled
                    unavailableReason={
                      aiStatus.quotaExhausted
                        ? "Daily AI limit reached."
                        : aiStatus.reason ?? "AI service is currently unavailable."
                    }
                  />
                </Link>
              );
            }
            return <HubTile key={hub.id} hub={hub} />;
          })}

          <button
            ref={importTileRef}
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="flex flex-col items-start gap-3 rounded-xl border border-border bg-surface p-5 text-left shadow-card transition-all hover:-translate-y-0.5 hover:border-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-md bg-primary-soft text-primary">
              <FileUp aria-hidden="true" className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold tracking-tight text-text">
                Import File
              </h3>
              <p className="hidden sm:block text-xs text-muted leading-relaxed">
                Pick a file first and see every compatible tool.
              </p>
            </div>
          </button>

          <input
            ref={importInputRef}
            type="file"
            multiple
            accept={ALL_ACCEPT}
            onChange={handleImportChange}
            className="sr-only"
          />
        </div>
      </section>

      {/* 4. Recent Documents */}
      <section className="space-y-3">
        <SectionHeader
          title="Recent Documents"
          count={0}
          action={
            <Select
              aria-label="Sort recent documents"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-auto min-h-9 py-1 text-xs"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="name">Name</option>
            </Select>
          }
        />

        <EmptyState
          icon={<FolderOpen className="h-6 w-6" />}
          title="No documents yet"
          message="Files you process will show up here."
          actions={[
            { label: "Scan", href: "/ocr/scan", variant: "primary" },
            {
              label: "Import File",
              onClick: () => importInputRef.current?.click(),
              variant: "secondary",
            },
          ]}
        />
      </section>

      {/* Import File Sheet / Dialog */}
      {sheetOpen && primaryImported && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-sheet-title"
          className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-text/40 p-0 sm:p-4"
        >
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-t-xl sm:rounded-xl border border-border bg-surface p-5 shadow-float space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="neutral">
                    {fileTypeLabel(primaryImported.name, primaryImported.type)}
                  </Badge>
                  <span className="text-xs text-muted">
                    {formatBytes(primaryImported.size)}
                    {importedFiles.length > 1
                      ? ` (+${importedFiles.length - 1} more)`
                      : ""}
                  </span>
                </div>
                <h2
                  id="import-sheet-title"
                  title={primaryImported.name}
                  className="text-base font-bold tracking-tight text-text truncate"
                >
                  {primaryImported.name}
                </h2>
              </div>
              <IconButton
                ref={sheetCloseRef}
                aria-label="Close file actions"
                onClick={() => {
                  setSheetOpen(false);
                  importTileRef.current?.focus();
                }}
              >
                <X className="h-4 w-4" />
              </IconButton>
            </div>

            {matchedGroups.length > 0 ? (
              <div className="space-y-4">
                {matchedGroups.map((group) => (
                  <div key={group.hub.id} className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">
                      {group.hub.name}
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {group.tools.map((tool) => (
                        <ToolCard
                          key={tool.id}
                          tool={tool}
                          compact
                          unavailable={Boolean(tool.requiresAi && aiUnavailable)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-sm border border-border bg-surface-2 p-3 text-xs text-muted">
                No tools match this file type yet. Supported types: PDF, DOCX,
                PNG, JPG, TIFF, and TXT.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
