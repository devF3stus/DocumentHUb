import Link from "next/link";
import { HUB_TINT_CLASSES, ToolIcon } from "@/components/shared/ToolIcon";
import { Badge } from "@/components/ui/Badge";
import type { Tool } from "@/lib/tools";

export interface ToolCardProps {
  tool: Tool;
  compact?: boolean;
  unavailable?: boolean;
}

export function ToolCard({
  tool,
  compact = false,
  unavailable = false,
}: ToolCardProps) {
  const tint = HUB_TINT_CLASSES[tool.hub];

  return (
    <Link
      href={tool.route}
      className={`group flex items-start gap-3 rounded-card border border-border bg-surface shadow-card transition-all hover:-translate-y-0.5 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
        compact ? "p-3" : "p-4"
      }`}
    >
      <div
        className={`flex shrink-0 items-center justify-center rounded-sm ${tint.soft} ${tint.text} ${
          compact ? "h-9 w-9" : "h-10 w-10"
        }`}
      >
        <ToolIcon name={tool.icon} className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold tracking-tight text-text truncate">
            {tool.name}
          </h3>
          {unavailable ? (
            <Badge variant="warning">Unavailable</Badge>
          ) : (
            tool.requiresAi && <Badge variant="ai">AI</Badge>
          )}
        </div>
        <p className="text-xs text-muted line-clamp-2 leading-relaxed">
          {tool.description}
        </p>
      </div>
    </Link>
  );
}
