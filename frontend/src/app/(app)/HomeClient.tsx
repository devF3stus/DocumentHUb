"use client";

import { FileText, FileUp, FolderOpen, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { DocumentCard } from "@/components/shared/DocumentCard";
import { FileActionsSheet } from "@/components/shared/FileActionsSheet";
import { HubTile } from "@/components/shared/HubTile";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { HUB_TINT_CLASSES, ToolIcon } from "@/components/shared/ToolIcon";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/Feedback";
import { Select } from "@/components/ui/FormFields";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { useRecent, type RecentDoc } from "@/features/recent/RecentProvider";
import {
  WORKFLOW_JOB_STORAGE_KEY,
  WORKFLOW_TTL_MS,
} from "@/features/workflows/api";
import { fileTypeLabel, formatBytes } from "@/lib/files";
import { useAiStatus } from "@/lib/hooks/useAiStatus";
import {
  HUBS,
  TOOLS,
  getHub,
  searchTools,
  type Tool,
} from "@/lib/tools";

const ALL_ACCEPT = Array.from(
  new Set(TOOLS.flatMap((t) => [...t.accepts.extensions, ...t.accepts.mimeTypes]))
).join(",");

type SearchEntry =
  | { kind: "tool"; id: string; tool: Tool }
  | { kind: "doc"; id: string; doc: RecentDoc };

function hasActiveWorkflowJob(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.sessionStorage.getItem(WORKFLOW_JOB_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { jobId?: string; startedAt?: number };
    if (typeof parsed.jobId !== "string" || typeof parsed.startedAt !== "number") {
      return false;
    }
    return Date.now() - parsed.startedAt < WORKFLOW_TTL_MS;
  } catch {
    return false;
  }
}

export function HomeClient() {
  const router = useRouter();
  const aiStatus = useAiStatus();
  const { recents, addImports } = useRecent();

  // Workflow in-progress banner
  const [hasWorkflowJob, setHasWorkflowJob] = useState(false);
  const [jobBannerDismissed, setJobBannerDismissed] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setHasWorkflowJob(hasActiveWorkflowJob());
    });
    return () => cancelAnimationFrame(id);
  }, []);

  // Search combobox state
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  // Shared FileActionsSheet state
  const importInputRef = useRef<HTMLInputElement>(null);
  const importTileRef = useRef<HTMLButtonElement>(null);
  const [sheetState, setSheetState] = useState<{
    open: boolean;
    file?: File | null;
    extraFiles?: File[];
    recentDoc?: RecentDoc | null;
  }>({ open: false });

  // Desktop drag-and-drop overlay state
  const [draggingOver, setDraggingOver] = useState(false);
  const dragDepthRef = useRef(0);

  // Recent docs sort
  const [sortBy, setSortBy] = useState("newest");

  const toolResults = useMemo(() => searchTools(query).slice(0, 8), [query]);
  const docResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return recents
      .filter((d) => d.name.toLowerCase().includes(q))
      .slice(0, 3);
  }, [query, recents]);

  const flatSearchItems: SearchEntry[] = useMemo(
    () => [
      ...toolResults.map((tool) => ({
        kind: "tool" as const,
        id: `tool-${tool.id}`,
        tool,
      })),
      ...docResults.map((doc) => ({
        kind: "doc" as const,
        id: `doc-${doc.id}`,
        doc,
      })),
    ],
    [docResults, toolResults]
  );

  const hasQuery = query.trim().length > 0;
  const aiUnavailable =
    !aiStatus.loading && (!aiStatus.available || aiStatus.quotaExhausted);

  const sortedRecents = useMemo(() => {
    const copy = [...recents];
    if (sortBy === "oldest") {
      return copy.sort((a, b) => a.createdAt - b.createdAt);
    }
    if (sortBy === "name") {
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    }
    return copy.sort((a, b) => b.createdAt - a.createdAt);
  }, [recents, sortBy]);

  const topRecents = sortedRecents.slice(0, 5);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const openPickedFilesSheet = (picked: File[]) => {
    if (picked.length === 0) return;
    addImports(picked);
    setSheetState({
      open: true,
      file: picked[0],
      extraFiles: picked,
      recentDoc: null,
    });
  };

  const handleSelectSearchEntry = (entry: SearchEntry) => {
    setSearchOpen(false);
    if (entry.kind === "tool") {
      router.push(entry.tool.route);
    } else {
      setSheetState({
        open: true,
        file: null,
        extraFiles: undefined,
        recentDoc: entry.doc,
      });
    }
  };

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!hasQuery) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSearchOpen(true);
      setActiveIndex((prev) =>
        flatSearchItems.length === 0 ? -1 : (prev + 1) % flatSearchItems.length
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSearchOpen(true);
      setActiveIndex((prev) =>
        flatSearchItems.length === 0
          ? -1
          : (prev - 1 + flatSearchItems.length) % flatSearchItems.length
      );
    } else if (
      e.key === "Enter" &&
      activeIndex >= 0 &&
      flatSearchItems[activeIndex]
    ) {
      e.preventDefault();
      handleSelectSearchEntry(flatSearchItems[activeIndex]);
    } else if (e.key === "Escape") {
      setSearchOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleImportChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    openPickedFilesSheet(picked);
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setDraggingOver(true);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setDraggingOver(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setDraggingOver(false);
    const dropped = Array.from(e.dataTransfer.files ?? []);
    openPickedFilesSheet(dropped);
  };

  return (
    <div
      className="relative space-y-8"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Desktop drag-and-drop overlay */}
      {draggingOver && (
        <div className="hidden lg:flex fixed inset-0 z-40 items-center justify-center bg-primary-soft/85 backdrop-blur-xs pointer-events-none">
          <div className="rounded-xl border-2 border-dashed border-primary bg-surface px-8 py-6 text-center shadow-float space-y-2">
            <FileUp className="mx-auto h-8 w-8 text-primary" />
            <p className="text-base font-bold text-text">
              Drop to choose what to do
            </p>
          </div>
        </div>
      )}

      {/* Active Smart Workflow job banner */}
      {hasWorkflowJob && !jobBannerDismissed && (
        <StatusBanner
          variant="info"
          title="You have a combined PDF in progress"
          message="Your job is kept for about 15 minutes."
          onDismiss={() => setJobBannerDismissed(true)}
          extra={
            <Link
              href="/workflows"
              className="inline-block text-xs font-semibold text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              Open
            </Link>
          }
        />
      )}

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
            aria-label="Search tools and recent documents"
            aria-expanded={searchOpen && hasQuery}
            aria-controls={listboxId}
            aria-activedescendant={
              activeIndex >= 0 && flatSearchItems[activeIndex]
                ? `search-option-${flatSearchItems[activeIndex].id}`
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
            placeholder="Search tools or recent documents…"
            className="min-h-12 w-full rounded-xl border border-border bg-surface pl-11 pr-4 text-sm text-text placeholder:text-muted shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          />
        </div>

        {searchOpen && hasQuery && (
          <div
            id={listboxId}
            role="listbox"
            className="absolute inset-x-0 z-30 mt-2 max-h-96 overflow-y-auto rounded-md border border-border bg-surface p-1.5 shadow-float space-y-2"
          >
            {flatSearchItems.length > 0 ? (
              <>
                {toolResults.length > 0 && (
                  <div role="group" aria-labelledby="search-group-tools">
                    <p
                      id="search-group-tools"
                      className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-muted"
                    >
                      Tools
                    </p>
                    {toolResults.map((tool, idx) => {
                      const hub = getHub(tool.hub);
                      const tint = HUB_TINT_CLASSES[tool.hub];
                      const isSelected = idx === activeIndex;
                      return (
                        <Link
                          key={tool.id}
                          id={`search-option-tool-${tool.id}`}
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
                            <span className="font-semibold truncate">
                              {tool.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {tool.requiresAi && aiUnavailable && (
                              <Badge variant="warning">Unavailable</Badge>
                            )}
                            {hub && (
                              <span className="text-xs text-muted">
                                {hub.name}
                              </span>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {docResults.length > 0 && (
                  <div role="group" aria-labelledby="search-group-docs">
                    <p
                      id="search-group-docs"
                      className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-muted"
                    >
                      Recent documents
                    </p>
                    {docResults.map((doc, docIdx) => {
                      const flatIdx = toolResults.length + docIdx;
                      const isSelected = flatIdx === activeIndex;
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          id={`search-option-doc-${doc.id}`}
                          role="option"
                          aria-selected={isSelected}
                          onClick={() =>
                            handleSelectSearchEntry({
                              kind: "doc",
                              id: `doc-${doc.id}`,
                              doc,
                            })
                          }
                          className={`flex w-full min-h-11 items-center justify-between gap-3 rounded-sm px-3 py-2 text-left text-sm transition-colors ${
                            isSelected
                              ? "bg-primary-soft text-primary"
                              : "text-text hover:bg-surface-2"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-surface-2 text-muted">
                              <FileText className="h-4 w-4" />
                            </span>
                            <span className="font-semibold truncate">
                              {doc.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Badge variant="neutral">
                              {fileTypeLabel(doc.name, doc.mime)}
                            </Badge>
                            <span className="text-xs text-muted">
                              {formatBytes(doc.size)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="p-3 text-xs text-muted flex flex-wrap items-center justify-between gap-2">
                <span>No tools or documents match &ldquo;{query.trim()}&rdquo;.</span>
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
          count={recents.length}
          action={
            <div className="flex items-center gap-2">
              {recents.length > 5 && (
                <Link
                  href="/folders"
                  className="text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm px-1"
                >
                  See all
                </Link>
              )}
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
            </div>
          }
        />

        {topRecents.length > 0 ? (
          <div className="space-y-2.5">
            {topRecents.map((doc) => (
              <DocumentCard
                key={doc.id}
                doc={doc}
                onUseInTool={(pickedDoc) =>
                  setSheetState({
                    open: true,
                    file: null,
                    extraFiles: undefined,
                    recentDoc: pickedDoc,
                  })
                }
              />
            ))}
            <p className="text-xs text-muted pt-1">
              Using a shared computer?{" "}
              <Link
                href="/settings#recent-documents"
                className="font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
              >
                Turn this off in Settings
              </Link>
              .
            </p>
          </div>
        ) : (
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
        )}
      </section>

      {/* Shared FileActionsSheet */}
      <FileActionsSheet
        open={sheetState.open}
        file={sheetState.file}
        extraFiles={sheetState.extraFiles}
        recentDoc={sheetState.recentDoc}
        title="What do you want to do with this file?"
        onClose={() => setSheetState({ open: false })}
        onReturnFocus={() => importTileRef.current?.focus()}
      />
    </div>
  );
}
