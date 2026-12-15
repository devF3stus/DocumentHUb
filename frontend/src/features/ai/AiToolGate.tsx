"use client";

import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { useAiStatus } from "@/lib/hooks/useAiStatus";

export interface AiToolGateProps {
  children: ReactNode;
  alternativeHint?: string;
  alternativeHref?: string;
  alternativeLabel?: string;
}

export function AiToolGate({
  children,
  alternativeHint,
  alternativeHref,
  alternativeLabel,
}: AiToolGateProps) {
  const aiStatus = useAiStatus();

  if (aiStatus.loading) {
    return (
      <div className="mx-auto w-full max-w-[760px] space-y-4">
        <div className="rounded-card border border-border bg-surface p-6 shadow-card space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-12 w-12 rounded-md" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-72" />
            </div>
          </div>
          <Skeleton className="h-32 w-full rounded-sm" />
          <Skeleton className="h-11 w-full rounded-sm" />
        </div>
      </div>
    );
  }

  if (aiStatus.globalExhausted) {
    const baseMsg =
      "AI is very busy today and has reached its daily limit. Please try again tomorrow.";
    const message = alternativeHint ? `${baseMsg} ${alternativeHint}` : baseMsg;

    return (
      <div className="mx-auto w-full max-w-[760px]">
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="Daily AI limit reached"
          message={message}
          actions={[
            { label: "Settings › AI", href: "/settings", variant: "primary" },
            ...(alternativeHref && alternativeLabel
              ? [
                  {
                    label: alternativeLabel,
                    href: alternativeHref,
                    variant: "secondary" as const,
                  },
                ]
              : []),
          ]}
        />
      </div>
    );
  }

  if (aiStatus.quotaExhausted) {
    const baseMsg =
      "You've used today's AI requests. They reset at midnight (EAT).";
    const message = alternativeHint ? `${baseMsg} ${alternativeHint}` : baseMsg;

    return (
      <div className="mx-auto w-full max-w-[760px]">
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="Daily AI limit reached"
          message={message}
          actions={[
            { label: "Settings › AI", href: "/settings", variant: "primary" },
            ...(alternativeHref && alternativeLabel
              ? [
                  {
                    label: alternativeLabel,
                    href: alternativeHref,
                    variant: "secondary" as const,
                  },
                ]
              : []),
          ]}
        />
      </div>
    );
  }

  if (!aiStatus.available) {
    const reason =
      aiStatus.reason ?? "AI features are turned off on this server.";
    const message = alternativeHint ? `${reason} ${alternativeHint}` : reason;

    return (
      <div className="mx-auto w-full max-w-[760px]">
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="AI Assistant is unavailable"
          message={message}
          actions={[
            { label: "Settings › AI", href: "/settings", variant: "primary" },
            ...(alternativeHref && alternativeLabel
              ? [
                  {
                    label: alternativeLabel,
                    href: alternativeHref,
                    variant: "secondary" as const,
                  },
                ]
              : []),
          ]}
        />
      </div>
    );
  }

  return <>{children}</>;
}
