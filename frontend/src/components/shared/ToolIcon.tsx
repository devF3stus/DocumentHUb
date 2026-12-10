import {
  ArrowUpDown,
  FileCode,
  FileOutput,
  FilePlus,
  FileSearch,
  FileSignature,
  FileText,
  GitCompare,
  Image as ImageIcon,
  Layers,
  ListChecks,
  ListOrdered,
  Lock,
  Minimize2,
  RefreshCw,
  RotateCw,
  ScanLine,
  Scissors,
  Sparkles,
  Tag,
  Trash2,
  Unlock,
  Workflow,
} from "lucide-react";
import type { HubId, ToolIconName } from "@/lib/tools";

export const HUB_TINT_CLASSES: Record<HubId, { soft: string; text: string }> = {
  pdf: { soft: "bg-hub-pdf-soft", text: "text-hub-pdf" },
  convert: { soft: "bg-hub-convert-soft", text: "text-hub-convert" },
  ocr: { soft: "bg-hub-ocr-soft", text: "text-hub-ocr" },
  ai: { soft: "bg-hub-ai-soft", text: "text-hub-ai" },
  workflows: { soft: "bg-hub-workflow-soft", text: "text-hub-workflow" },
};

export function ToolIcon({
  name,
  className = "h-5 w-5",
}: {
  name: ToolIconName;
  className?: string;
}) {
  switch (name) {
    case "scan":
      return <ScanLine aria-hidden="true" className={className} />;
    case "file-search":
      return <FileSearch aria-hidden="true" className={className} />;
    case "file-text":
      return <FileText aria-hidden="true" className={className} />;
    case "layers":
      return <Layers aria-hidden="true" className={className} />;
    case "scissors":
      return <Scissors aria-hidden="true" className={className} />;
    case "file-plus":
      return <FilePlus aria-hidden="true" className={className} />;
    case "trash":
      return <Trash2 aria-hidden="true" className={className} />;
    case "arrow-up-down":
      return <ArrowUpDown aria-hidden="true" className={className} />;
    case "rotate-cw":
      return <RotateCw aria-hidden="true" className={className} />;
    case "minimize":
      return <Minimize2 aria-hidden="true" className={className} />;
    case "image":
      return <ImageIcon aria-hidden="true" className={className} />;
    case "lock":
      return <Lock aria-hidden="true" className={className} />;
    case "unlock":
      return <Unlock aria-hidden="true" className={className} />;
    case "refresh-cw":
      return <RefreshCw aria-hidden="true" className={className} />;
    case "file-code":
      return <FileCode aria-hidden="true" className={className} />;
    case "file-output":
      return <FileOutput aria-hidden="true" className={className} />;
    case "sparkles":
      return <Sparkles aria-hidden="true" className={className} />;
    case "tag":
      return <Tag aria-hidden="true" className={className} />;
    case "list-checks":
      return <ListChecks aria-hidden="true" className={className} />;
    case "file-signature":
      return <FileSignature aria-hidden="true" className={className} />;
    case "git-compare":
      return <GitCompare aria-hidden="true" className={className} />;
    case "list-ordered":
      return <ListOrdered aria-hidden="true" className={className} />;
    case "workflow":
      return <Workflow aria-hidden="true" className={className} />;
  }
}
