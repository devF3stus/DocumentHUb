"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ToolStatus } from "@/components/shared/ToolPage";

export interface BlobToolResult {
  blob: Blob;
  filename: string;
}

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

export interface ToolRunContext {
  signal: AbortSignal;
  setUploadProgress: (pct: number) => void;
}

export function useToolRun<TResult = BlobToolResult>() {
  const [status, setStatus] = useState<ToolStatus>("idle");
  const [progress, setProgress] = useState<number | undefined>(undefined);
  const [result, setResult] = useState<TResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const runningRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    runningRef.current = false;
    setStatus("idle");
    setProgress(undefined);
    setResult(null);
    setError(null);
  }, []);

  const run = useCallback(
    async (task: (ctx: ToolRunContext) => Promise<TResult>): Promise<TResult | null> => {
      if (runningRef.current) return null;
      runningRef.current = true;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setStatus("processing");
      setProgress(undefined);
      setResult(null);
      setError(null);

      try {
        const output = await task({
          signal: controller.signal,
          setUploadProgress: (pct: number) => {
            if (!mountedRef.current || controller.signal.aborted) return;
            if (pct < 100) {
              setStatus("uploading");
              setProgress(pct);
            } else {
              setStatus("processing");
              setProgress(undefined);
            }
          },
        });

        if (!mountedRef.current || controller.signal.aborted) return null;
        setResult(output);
        setStatus("success");
        setProgress(undefined);
        return output;
      } catch (err) {
        if (!mountedRef.current || controller.signal.aborted) return null;
        let message = "Something went wrong. Please try again.";
        if (err instanceof ApiError) {
          message = err.detail || message;
        } else if (err instanceof TypeError) {
          message = "Can't reach the server. Check your connection and try again.";
        } else if (err instanceof Error && err.message) {
          message = err.message;
        }
        setError(message);
        setStatus("error");
        setProgress(undefined);
        return null;
      } finally {
        runningRef.current = false;
      }
    },
    []
  );

  return {
    status,
    progress,
    result,
    error,
    run,
    reset,
  };
}
