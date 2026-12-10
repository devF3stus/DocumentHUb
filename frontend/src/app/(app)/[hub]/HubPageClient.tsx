"use client";

import { ScanLine } from "lucide-react";
import { SmartWorkflowFlow } from "@/features/workflows/SmartWorkflowFlow";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { ToolCard } from "@/components/shared/ToolCard";
import { HUB_TINT_CLASSES, ToolIcon } from "@/components/shared/ToolIcon";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { useAiStatus } from "@/lib/hooks/useAiStatus";
import { getToolsByHub, type Hub } from "@/lib/tools";

export function HubPageClient({ hub }: { hub: Hub }) {
  const tools = getToolsByHub(hub.id);
  const tint = HUB_TINT_CLASSES[hub.tint];
  const aiStatus = useAiStatus();

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: hub.name }]} />

      <header className="flex items-start gap-3.5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md ${tint.soft} ${tint.text}`}
        >
          <ToolIcon name={hub.icon} className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-text">
            {hub.name}
          </h1>
          <p className="text-sm text-muted">{hub.description}</p>
        </div>
      </header>

      {hub.id === "ai" && (
        <div className="space-y-2">
          <StatusBanner
            variant={
              aiStatus.available && !aiStatus.quotaExhausted ? "info" : "warning"
            }
            title={
              aiStatus.loading
                ? "Checking AI provider..."
                : aiStatus.quotaExhausted
                ? "Daily AI limit reached"
                : aiStatus.available
                ? `AI Provider: ${aiStatus.provider}`
                : "AI Assistant Unavailable"
            }
            message={
              aiStatus.quotaExhausted
                ? "You've used today's AI requests. They reset tomorrow."
                : aiStatus.available
                ? aiStatus.usage
                  ? `${aiStatus.usage.remaining_today} of ${aiStatus.usage.daily_limit} AI requests left today. ${aiStatus.privacyDisclosure}`
                  : aiStatus.privacyDisclosure
                : `${aiStatus.reason ?? "AI is not configured."} ${aiStatus.privacyDisclosure}`
            }
          />
          {aiStatus.available &&
            aiStatus.provider.toLowerCase() === "mock" && (
              <div className="flex flex-wrap items-center gap-2 rounded-sm border border-border bg-warning-soft px-3 py-2 text-xs text-warning">
                <Badge variant="warning">Demo mode</Badge>
                <span>
                  AI is in demo mode. Results are sample output, not a real
                  analysis of your document.
                </span>
              </div>
            )}
        </div>
      )}

      {hub.id === "ocr" && (
        <section className="rounded-xl border border-border bg-surface p-6 shadow-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold tracking-tight text-text">
              Scan a document
            </h2>
            <p className="text-sm text-muted">
              Take a photo or upload an image or PDF to extract its text.
            </p>
          </div>
          <Button
            variant="primary"
            size="lg"
            href="/ocr/scan"
            leftIcon={<ScanLine className="h-5 w-5" />}
          >
            Start Scan
          </Button>
        </section>
      )}

      {hub.id === "workflows" ? (
        <div className="space-y-5">
          <section className="rounded-card border border-border bg-surface p-5 shadow-card space-y-3">
            <h2 className="text-sm font-bold tracking-tight text-text">
              How Smart Workflows work
            </h2>
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              {[
                ["1. Analyze", "Upload PDFs, Word docs, or images."],
                ["2. Build", "Review AI suggestions and set your order."],
                ["3. Progress", "Track background merging live."],
                ["4. Download", "Save your combined PDF bundle."],
              ].map(([title, desc]) => (
                <li
                  key={title}
                  className="rounded-sm border border-border bg-surface-2 p-3 space-y-0.5"
                >
                  <p className="font-bold text-text">{title}</p>
                  <p className="text-muted">{desc}</p>
                </li>
              ))}
            </ol>
          </section>
          <SmartWorkflowFlow />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {tools.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              unavailable={
                hub.id === "ai" &&
                !aiStatus.loading &&
                (!aiStatus.available || aiStatus.quotaExhausted)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
