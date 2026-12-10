"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  environment: string;
}

export type HealthStatus = "checking" | "online" | "offline";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const FOCUS_THROTTLE_MS = 30_000;

async function fetchBackendHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_URL}/health`);
  if (!res.ok) {
    throw new Error(`Backend responded with status ${res.status}`);
  }
  return (await res.json()) as HealthResponse;
}

export function useBackendHealth() {
  const [status, setStatus] = useState<HealthStatus>("checking");
  const [details, setDetails] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lastCheckRef = useRef<number>(0);

  const recheck = useCallback(async () => {
    lastCheckRef.current = Date.now();
    setStatus("checking");
    setError(null);
    try {
      const data = await fetchBackendHealth();
      setDetails(data);
      setStatus("online");
    } catch (err) {
      setDetails(null);
      setStatus("offline");
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach the FastAPI backend."
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    lastCheckRef.current = Date.now();

    fetchBackendHealth()
      .then((data) => {
        if (!cancelled) {
          setDetails(data);
          setStatus("online");
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDetails(null);
          setStatus("offline");
          setError(
            err instanceof Error
              ? err.message
              : "Unable to reach the FastAPI backend."
          );
        }
      });

    const handleFocus = () => {
      if (Date.now() - lastCheckRef.current >= FOCUS_THROTTLE_MS) {
        void recheck();
      }
    };

    window.addEventListener("focus", handleFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", handleFocus);
    };
  }, [recheck]);

  return {
    status,
    details,
    error,
    apiUrl: API_URL,
    recheck,
  };
}
