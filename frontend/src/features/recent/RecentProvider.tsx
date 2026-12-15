"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getExtension } from "@/lib/files";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export const RECENT_STORAGE_KEY = "dochub-recent-v1";
export const RECENT_ENABLED_KEY = "dochub-recent-enabled";
export const MAX_RECENT_ITEMS = 30;
export const MAX_MEMORY_FILES = 10;
export const MAX_MEMORY_BYTES = 100 * 1024 * 1024;
const DEDUPE_WINDOW_MS = 60_000;

export interface RecentDoc {
  id: string;
  name: string;
  extension: string;
  mime: string;
  size: number;
  pageCount?: number;
  createdAt: number;
  sourceToolId?: string;
  sourceLabel?: string;
  kind: "result" | "import";
  hasFile: boolean;
}

export interface AddResultMeta {
  sourceToolId?: string;
  sourceLabel?: string;
  pageCount?: number;
}

interface RecentContextValue {
  recents: RecentDoc[];
  enabled: boolean;
  setEnabled: (next: boolean) => void;
  addResult: (blob: Blob, filename: string, meta?: AddResultMeta) => string;
  addImports: (files: File[]) => string[];
  getFile: (id: string) => File | null;
  attachFile: (id: string, file: File) => void;
  setPageCount: (id: string, pageCount: number) => void;
  remove: (id: string) => void;
  clear: () => void;
}

const RecentContext = createContext<RecentContextValue | null>(null);

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseStoredEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(RECENT_ENABLED_KEY);
    return raw === "false" ? false : true;
  } catch {
    return true;
  }
}

function parseStoredRecents(): RecentDoc[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: RecentDoc[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === "object" &&
        typeof (item as RecentDoc).id === "string" &&
        typeof (item as RecentDoc).name === "string" &&
        typeof (item as RecentDoc).size === "number" &&
        typeof (item as RecentDoc).createdAt === "number"
      ) {
        const doc = item as RecentDoc;
        valid.push({
          id: doc.id,
          name: doc.name,
          extension:
            typeof doc.extension === "string"
              ? doc.extension
              : getExtension(doc.name),
          mime: typeof doc.mime === "string" ? doc.mime : "",
          size: doc.size,
          pageCount:
            typeof doc.pageCount === "number" ? doc.pageCount : undefined,
          createdAt: doc.createdAt,
          sourceToolId:
            typeof doc.sourceToolId === "string" ? doc.sourceToolId : undefined,
          sourceLabel:
            typeof doc.sourceLabel === "string" ? doc.sourceLabel : undefined,
          kind: doc.kind === "import" ? "import" : "result",
          hasFile: false, // Never persisted across reloads
        });
      }
      if (valid.length >= MAX_RECENT_ITEMS) break;
    }
    return valid;
  } catch {
    return [];
  }
}

function persistRecents(list: RecentDoc[], enabled: boolean): void {
  if (typeof window === "undefined" || !enabled) return;
  try {
    const metadataOnly = list.slice(0, MAX_RECENT_ITEMS).map((doc) => ({
      ...doc,
      hasFile: false,
    }));
    window.localStorage.setItem(
      RECENT_STORAGE_KEY,
      JSON.stringify(metadataOnly)
    );
  } catch {
    // Storage quota or privacy mode — fail silently
  }
}

export function RecentProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState<boolean>(parseStoredEnabled);
  const [recents, setRecents] = useState<RecentDoc[]>(() =>
    parseStoredEnabled() ? parseStoredRecents() : []
  );

  // LRU Map: insertion order = oldest -> newest
  const memoryFilesRef = useRef<Map<string, File>>(new Map());
  const recentsRef = useRef<RecentDoc[]>(recents);
  const enabledRef = useRef<boolean>(enabled);

  useEffect(() => {
    recentsRef.current = recents;
  }, [recents]);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const evictMemoryIfNeeded = useCallback(
    (incomingId: string, incomingFile: File) => {
      const map = memoryFilesRef.current;
      map.delete(incomingId);
      if (incomingFile.size <= MAX_MEMORY_BYTES) {
        map.set(incomingId, incomingFile);
      }

      const evictedIds = new Set<string>();
      const calcBytes = () => {
        let total = 0;
        map.forEach((f) => {
          total += f.size;
        });
        return total;
      };

      while (
        map.size > MAX_MEMORY_FILES ||
        calcBytes() > MAX_MEMORY_BYTES
      ) {
        const oldestKey = map.keys().next().value as string | undefined;
        if (!oldestKey) break;
        map.delete(oldestKey);
        evictedIds.add(oldestKey);
      }

      return evictedIds;
    },
    []
  );

  const commitList = useCallback((next: RecentDoc[]) => {
    const capped = next.slice(0, MAX_RECENT_ITEMS);
    recentsRef.current = capped;
    setRecents(capped);
    persistRecents(capped, enabledRef.current);
  }, []);

  const addFileEntry = useCallback(
    (
      file: File,
      kind: "result" | "import",
      meta?: AddResultMeta
    ): string => {
      const now = Date.now();
      const ext = getExtension(file.name);
      const mime = file.type || "";
      const current = recentsRef.current;

      const existing = current.find(
        (d) =>
          d.name === file.name &&
          d.size === file.size &&
          d.mime === mime &&
          now - d.createdAt < DEDUPE_WINDOW_MS
      );

      if (existing) {
        const evicted = evictMemoryIfNeeded(existing.id, file);
        const updated = current.map((d) => {
          if (d.id === existing.id) {
            return {
              ...d,
              hasFile: memoryFilesRef.current.has(existing.id),
              pageCount: meta?.pageCount ?? d.pageCount,
              sourceToolId: meta?.sourceToolId ?? d.sourceToolId,
              sourceLabel: meta?.sourceLabel ?? d.sourceLabel,
            };
          }
          if (evicted.has(d.id)) {
            return { ...d, hasFile: false };
          }
          return d;
        });
        commitList(updated);
        return existing.id;
      }

      const id = makeId();
      const evicted = evictMemoryIfNeeded(id, file);
      const entry: RecentDoc = {
        id,
        name: file.name,
        extension: ext,
        mime,
        size: file.size,
        pageCount: meta?.pageCount,
        createdAt: now,
        sourceToolId: meta?.sourceToolId,
        sourceLabel: meta?.sourceLabel,
        kind,
        hasFile: memoryFilesRef.current.has(id),
      };

      const nextList = [
        entry,
        ...current.map((d) =>
          evicted.has(d.id) ? { ...d, hasFile: false } : d
        ),
      ];
      commitList(nextList);
      return id;
    },
    [commitList, evictMemoryIfNeeded]
  );

  const addResult = useCallback(
    (blob: Blob, filename: string, meta?: AddResultMeta): string => {
      const file =
        blob instanceof File && blob.name === filename
          ? blob
          : new File([blob], filename, {
              type: blob.type || "application/octet-stream",
              lastModified: Date.now(),
            });
      return addFileEntry(file, "result", meta);
    },
    [addFileEntry]
  );

  const addImports = useCallback(
    (files: File[]): string[] => {
      return files.map((f) => addFileEntry(f, "import"));
    },
    [addFileEntry]
  );

  const getFile = useCallback((id: string): File | null => {
    const map = memoryFilesRef.current;
    const found = map.get(id);
    if (!found) return null;
    // Refresh LRU position
    map.delete(id);
    map.set(id, found);
    return found;
  }, []);

  const attachFile = useCallback(
    (id: string, file: File) => {
      const evicted = evictMemoryIfNeeded(id, file);
      const next = recentsRef.current.map((d) => {
        if (d.id === id) {
          return {
            ...d,
            size: file.size,
            mime: file.type || d.mime,
            hasFile: memoryFilesRef.current.has(id),
          };
        }
        if (evicted.has(d.id)) {
          return { ...d, hasFile: false };
        }
        return d;
      });
      commitList(next);
    },
    [commitList, evictMemoryIfNeeded]
  );

  const setPageCount = useCallback(
    (id: string, pageCount: number) => {
      const existing = recentsRef.current.find((d) => d.id === id);
      if (!existing || existing.pageCount === pageCount) return;
      const next = recentsRef.current.map((d) =>
        d.id === id ? { ...d, pageCount } : d
      );
      commitList(next);
    },
    [commitList]
  );

  const remove = useCallback(
    (id: string) => {
      memoryFilesRef.current.delete(id);
      const next = recentsRef.current.filter((d) => d.id !== id);
      commitList(next);
    },
    [commitList]
  );

  const clear = useCallback(() => {
    memoryFilesRef.current.clear();
    recentsRef.current = [];
    setRecents([]);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(RECENT_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }, []);

  const setEnabled = useCallback((next: boolean) => {
    enabledRef.current = next;
    setEnabledState(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(RECENT_ENABLED_KEY, String(next));
        if (!next) {
          window.localStorage.removeItem(RECENT_STORAGE_KEY);
        } else {
          persistRecents(recentsRef.current, true);
        }
      } catch {
        // ignore
      }
    }
  }, []);

  // Clear everything on Supabase sign-out
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        clear();
      }
    });
    return () => {
      data.subscription.unsubscribe();
    };
  }, [clear]);

  return (
    <RecentContext.Provider
      value={{
        recents,
        enabled,
        setEnabled,
        addResult,
        addImports,
        getFile,
        attachFile,
        setPageCount,
        remove,
        clear,
      }}
    >
      {children}
    </RecentContext.Provider>
  );
}

export function useRecent(): RecentContextValue {
  const ctx = useContext(RecentContext);
  if (!ctx) {
    return {
      recents: [],
      enabled: true,
      setEnabled: () => {},
      addResult: () => "",
      addImports: () => [],
      getFile: () => null,
      attachFile: () => {},
      setPageCount: () => {},
      remove: () => {},
      clear: () => {},
    };
  }
  return ctx;
}
