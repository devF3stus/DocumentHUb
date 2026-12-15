"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getAiIdentityHeaders,
  persistGuestTokenFromResponse,
} from "@/features/ai/aiHeaders";

export interface AiUsageStatus {
  used_today: number;
  daily_limit: number;
  remaining_today: number;
  scope?: "user" | "guest";
  resets_at?: string;
  timezone?: string;
  global_exhausted?: boolean;
  guest_token?: string;
}

interface AiStatusApiResponse {
  provider: string;
  configured: boolean;
  model: string;
  usage?: AiUsageStatus;
  privacy_disclosure: string;
}

export interface AiStatusState {
  loading: boolean;
  available: boolean;
  quotaExhausted: boolean;
  globalExhausted: boolean;
  provider: string;
  model: string;
  usage: AiUsageStatus | null;
  privacyDisclosure: string;
  reason: string | null;
  refresh: () => void;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const AI_STATUS_REFRESH_EVENT = "dochub:ai-status-refresh";

export function refreshAiStatus(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AI_STATUS_REFRESH_EVENT));
  }
}

export function useAiStatus(): AiStatusState {
  const [state, setState] = useState<Omit<AiStatusState, "refresh">>({
    loading: true,
    available: false,
    quotaExhausted: false,
    globalExhausted: false,
    provider: "openrouter",
    model: "",
    usage: null,
    privacyDisclosure:
      "AI outputs are suggestions only and require your approval.",
    reason: null,
  });

  const fetchStatus = useCallback(async (isCancelled?: () => boolean) => {
    try {
      const headers = await getAiIdentityHeaders();
      const res = await fetch(`${API_URL}/api/v1/ai/status`, { headers });
      const data: AiStatusApiResponse | null = res.ok
        ? ((await res.json()) as AiStatusApiResponse)
        : null;
      if (isCancelled?.()) return;

      if (!data) {
        const errBody = (await res.json().catch(() => ({}))) as {
          detail?: string;
        };
        setState((prev) => ({
          ...prev,
          loading: false,
          available: false,
          quotaExhausted: false,
          globalExhausted: false,
          reason:
            typeof errBody.detail === "string" && errBody.detail.trim()
              ? errBody.detail.trim()
              : "AI status could not be loaded from the server.",
        }));
        return;
      }

      persistGuestTokenFromResponse(res, data.usage?.guest_token);

      const usage = data.usage ?? null;
      const globalExhausted = Boolean(usage?.global_exhausted);
      const quotaExhausted =
        data.configured &&
        usage !== null &&
        (usage.remaining_today <= 0 || globalExhausted);

      setState({
        loading: false,
        available: data.configured,
        quotaExhausted,
        globalExhausted,
        provider: data.provider,
        model: data.model,
        usage,
        privacyDisclosure: data.privacy_disclosure,
        reason: data.configured
          ? null
          : `No API key configured for ${data.provider}.`,
      });
    } catch {
      if (isCancelled?.()) return;
      setState((prev) => ({
        ...prev,
        loading: false,
        available: false,
        quotaExhausted: false,
        globalExhausted: false,
        reason: "AI service is currently unreachable.",
      }));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const isCancelled = () => cancelled;

    const initialId = requestAnimationFrame(() => {
      if (!cancelled) void fetchStatus(isCancelled);
    });

    const handleRefresh = () => {
      void fetchStatus(isCancelled);
    };
    window.addEventListener(AI_STATUS_REFRESH_EVENT, handleRefresh);

    return () => {
      cancelled = true;
      cancelAnimationFrame(initialId);
      window.removeEventListener(AI_STATUS_REFRESH_EVENT, handleRefresh);
    };
  }, [fetchStatus]);

  return {
    ...state,
    refresh: refreshAiStatus,
  };
}
