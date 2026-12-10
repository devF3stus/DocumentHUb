"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getWorkflowJobStatus,
  type WorkflowJobStatus,
} from "@/features/workflows/api";
import { ApiError } from "@/lib/useToolRun";

const FAST_POLL_MS = 1500;
const SLOW_POLL_MS = 5000;
const SLOW_AFTER_MS = 60_000;
const TIMEOUT_MS = 10 * 60_000;
const MAX_TRANSIENT_RETRIES = 3;

export interface UseJobProgressResult {
  job: WorkflowJobStatus | null;
  error: string | null;
  expired: boolean;
  timedOut: boolean;
  elapsedSeconds: number;
  keepWaiting: () => void;
}

export function useJobProgress(
  jobId: string | null,
  startedAtMs?: number
): UseJobProgressResult {
  const [job, setJob] = useState<WorkflowJobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [waitEpoch, setWaitEpoch] = useState(0);

  const pollStartRef = useRef<number>(startedAtMs ?? 0);
  const transientErrorsRef = useRef(0);

  useEffect(() => {
    if (!jobId) {
      const id = requestAnimationFrame(() => {
        setJob(null);
        setError(null);
        setExpired(false);
        setTimedOut(false);
        setElapsedSeconds(0);
      });
      return () => cancelAnimationFrame(id);
    }

    pollStartRef.current = startedAtMs ?? Date.now();
    transientErrorsRef.current = 0;

    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let abortCtrl: AbortController | null = null;

    const elapsedTimer = setInterval(() => {
      if (!cancelled) {
        setElapsedSeconds(
          Math.max(0, Math.floor((Date.now() - pollStartRef.current) / 1000))
        );
      }
    }, 1000);

    const scheduleNext = () => {
      if (cancelled) return;
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }
      const elapsed = Date.now() - pollStartRef.current;
      const delay = elapsed >= SLOW_AFTER_MS ? SLOW_POLL_MS : FAST_POLL_MS;
      timerId = setTimeout(() => {
        void pollOnce();
      }, delay);
    };

    const pollOnce = async () => {
      if (cancelled) return;
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }

      const elapsed = Date.now() - pollStartRef.current;
      if (elapsed >= TIMEOUT_MS) {
        setTimedOut(true);
        setError(
          "This is taking longer than expected. You can keep waiting or start again."
        );
        return;
      }

      abortCtrl?.abort();
      abortCtrl = new AbortController();

      try {
        const nextJob = await getWorkflowJobStatus(jobId, abortCtrl.signal);
        if (cancelled) return;

        transientErrorsRef.current = 0;
        setJob(nextJob);
        setError(null);
        setExpired(false);
        setTimedOut(false);

        if (nextJob.status === "completed") {
          return;
        }
        if (nextJob.status === "failed") {
          setError(nextJob.error ?? "Background job failed.");
          return;
        }
        scheduleNext();
      } catch (err) {
        if (
          cancelled ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }

        if (err instanceof ApiError && err.status === 404) {
          setExpired(true);
          setError(
            "This job is no longer available. It may have expired. Please build again."
          );
          return;
        }

        transientErrorsRef.current += 1;
        if (transientErrorsRef.current <= MAX_TRANSIENT_RETRIES) {
          scheduleNext();
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "Lost connection while checking job progress."
        );
      }
    };

    const handleVisibility = () => {
      if (
        !cancelled &&
        document.visibilityState === "visible" &&
        !timerId
      ) {
        void pollOnce();
      } else if (document.visibilityState === "hidden" && timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    void pollOnce();

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
      clearInterval(elapsedTimer);
      abortCtrl?.abort();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [jobId, startedAtMs, waitEpoch]);

  const keepWaiting = useCallback(() => {
    pollStartRef.current = Date.now();
    setTimedOut(false);
    setError(null);
    setWaitEpoch((v) => v + 1);
  }, []);

  return {
    job,
    error,
    expired,
    timedOut,
    elapsedSeconds,
    keepWaiting,
  };
}
