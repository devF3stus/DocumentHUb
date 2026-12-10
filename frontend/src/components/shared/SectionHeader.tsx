import type { ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";

export interface SectionHeaderProps {
  title: string;
  count?: number;
  action?: ReactNode;
}

export function SectionHeader({ title, count, action }: SectionHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-bold tracking-tight text-text">{title}</h2>
        {typeof count === "number" && <Badge variant="neutral">{count}</Badge>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
