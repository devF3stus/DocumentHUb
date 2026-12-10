"use client";

import { Badge } from "@/components/ui/Badge";
import { useAiStatus } from "@/lib/hooks/useAiStatus";

export function AiDisclaimer({ modelUsed }: { modelUsed?: string }) {
  const { provider } = useAiStatus();
  const isMock = provider.toLowerCase() === "mock";

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs text-muted">
          AI can make mistakes. Check important details.
          {modelUsed ? ` · Model: ${modelUsed}` : ""}
        </p>
        {isMock && <Badge variant="warning">Demo mode</Badge>}
      </div>
      {isMock && (
        <p className="text-xs text-warning">
          AI is in demo mode. Results are sample output, not a real analysis of
          your document.
        </p>
      )}
    </div>
  );
}
