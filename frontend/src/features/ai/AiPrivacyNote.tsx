"use client";

import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Disclosure } from "@/components/ui/Disclosure";
import { useAiStatus } from "@/lib/hooks/useAiStatus";

export function AiPrivacyNote() {
  const { provider, privacyDisclosure, usage } = useAiStatus();
  const providerLabel = provider ? provider : "the AI provider";
  const isMock = provider.toLowerCase() === "mock";
  const lowQuota = usage !== null && usage.remaining_today <= 5;

  return (
    <div className="rounded-sm border border-border bg-surface-2 p-3 space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2 text-xs text-muted min-w-0 flex-1">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-hub-ai mt-0.5"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            Your document&apos;s text will be sent to {providerLabel} to
            generate this result.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {isMock && <Badge variant="warning">Demo mode</Badge>}
          {usage !== null && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                lowQuota
                  ? "bg-warning-soft text-warning"
                  : "bg-surface text-muted border border-border"
              }`}
            >
              {usage.remaining_today} of {usage.daily_limit} AI requests left today on this server
            </span>
          )}
        </div>
      </div>

      {isMock && (
        <p className="text-xs text-warning leading-relaxed">
          AI is in demo mode. Results are sample output, not a real analysis of
          your document.
        </p>
      )}

      <Disclosure title="Learn more">
        <div className="space-y-1.5 text-xs text-muted leading-relaxed">
          <p>{privacyDisclosure}</p>
          <p>
            Reading your document (local PDF or TXT, DOCX conversion, or OCR)
            does not use your daily AI quota.
          </p>
        </div>
      </Disclosure>
    </div>
  );
}
