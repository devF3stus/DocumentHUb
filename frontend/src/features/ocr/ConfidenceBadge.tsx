import { Badge } from "@/components/ui/Badge";

export function ConfidenceBadge({ confidence }: { confidence: number }) {
  const rounded = Math.round(confidence);
  const variant =
    rounded >= 85 ? "success" : rounded >= 70 ? "neutral" : "warning";
  const label =
    rounded >= 85
      ? "High confidence"
      : rounded >= 70
      ? "Good confidence"
      : "Low confidence";

  return (
    <Badge variant={variant}>
      Confidence {rounded}% &middot; {label}
    </Badge>
  );
}
