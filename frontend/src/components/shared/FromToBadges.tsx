import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

export function FromToBadges({ from, to }: { from: string; to: string }) {
  return (
    <div className="flex items-center gap-2">
      <Badge variant="convert">{from}</Badge>
      <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 text-muted" />
      <Badge variant="convert">{to}</Badge>
    </div>
  );
}
