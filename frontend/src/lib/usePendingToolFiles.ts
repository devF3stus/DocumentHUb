"use client";

import { useEffect, useRef } from "react";
import { matchesAccept } from "@/lib/files";
import { usePendingFiles } from "@/lib/pendingFiles";
import type { Tool } from "@/lib/tools";

/**
 * On mount, consumes matching pending files from the Import File store once.
 */
export function usePendingToolFiles(
  tool: Tool,
  onLoaded: (files: File[]) => void
) {
  const { pendingFiles, clearPendingFiles } = usePendingFiles();
  const consumedRef = useRef(false);

  useEffect(() => {
    if (consumedRef.current || pendingFiles.length === 0) return;
    consumedRef.current = true;
    const matched = pendingFiles.filter((f) => matchesAccept(f, tool.accepts));
    clearPendingFiles();
    if (matched.length > 0) {
      onLoaded(tool.multiple ? matched : [matched[0]]);
    }
  }, [clearPendingFiles, onLoaded, pendingFiles, tool.accepts, tool.multiple]);
}
