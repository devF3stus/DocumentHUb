import Link from "next/link";
import { HUB_TINT_CLASSES, ToolIcon } from "@/components/shared/ToolIcon";
import { Badge } from "@/components/ui/Badge";
import type { Hub } from "@/lib/tools";

export interface HubTileProps {
  hub: Hub;
  disabled?: boolean;
  unavailableReason?: string;
}

export function HubTile({
  hub,
  disabled = false,
  unavailableReason,
}: HubTileProps) {
  const tint = HUB_TINT_CLASSES[hub.tint];

  const inner = (
    <div className="flex flex-col items-start gap-3">
      <div className="flex w-full items-start justify-between gap-2">
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-md ${tint.soft} ${tint.text}`}
        >
          <ToolIcon name={hub.icon} className="h-6 w-6" />
        </div>
        {disabled && <Badge variant="warning">Unavailable</Badge>}
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-bold tracking-tight text-text">{hub.name}</h3>
        <p className="hidden sm:block text-xs text-muted leading-relaxed">
          {disabled && unavailableReason ? unavailableReason : hub.description}
        </p>
      </div>
    </div>
  );

  if (disabled) {
    return (
      <div
        aria-disabled="true"
        className="rounded-xl border border-border bg-surface p-5 opacity-70 shadow-card cursor-not-allowed"
      >
        {inner}
      </div>
    );
  }

  return (
    <Link
      href={hub.route}
      className="block rounded-xl border border-border bg-surface p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    >
      {inner}
    </Link>
  );
}
