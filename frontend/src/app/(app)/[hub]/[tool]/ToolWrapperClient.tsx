"use client";

import { AiAssistantWorkspace, type AiAction } from "@/components/AiAssistantWorkspace";
import { ConversionWorkspace, type ConversionOp } from "@/components/ConversionWorkspace";
import { OcrWorkspace } from "@/components/OcrWorkspace";
import { PdfWorkspace, type PdfOperation } from "@/components/PdfWorkspace";
import { SmartWorkflowWorkspace } from "@/components/SmartWorkflowWorkspace";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { HUB_TINT_CLASSES, ToolIcon } from "@/components/shared/ToolIcon";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { TOOL_COMPONENTS } from "@/features/toolComponents";
import { getHub, type Tool } from "@/lib/tools";

const AI_ACTIONS = new Set<AiAction>([
  "summarize",
  "classify",
  "extract",
  "suggest-filename",
  "compare",
]);

function mapConvertOp(toolId: string): ConversionOp {
  if (toolId === "word-merge") return "merge-docx";
  if (toolId === "word-generate") return "generate-docx";
  return toolId.replace("convert-", "") as ConversionOp;
}

export function ToolWrapperClient({ tool }: { tool: Tool }) {
  const RedesignedTool = TOOL_COMPONENTS[tool.id];
  if (RedesignedTool) {
    return <RedesignedTool tool={tool} />;
  }

  const hub = getHub(tool.hub);
  const tint = HUB_TINT_CLASSES[tool.hub];

  const renderWorkspace = () => {
    if (tool.hub === "pdf") {
      const op = tool.id.replace("pdf-", "") as PdfOperation;
      return <PdfWorkspace initialOperation={op} />;
    }
    if (tool.hub === "convert") {
      return <ConversionWorkspace initialOperation={mapConvertOp(tool.id)} />;
    }
    if (tool.hub === "ocr") {
      return <OcrWorkspace />;
    }
    if (tool.hub === "ai") {
      const action = tool.id.replace("ai-", "") as AiAction;
      if (AI_ACTIONS.has(action)) {
        return <AiAssistantWorkspace initialOperation={action} />;
      }
      return <AiAssistantWorkspace />;
    }
    return <SmartWorkflowWorkspace />;
  };

  return (
    <div className="mx-auto w-full max-w-[760px] space-y-5">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          ...(hub ? [{ label: hub.name, href: hub.route }] : []),
          { label: tool.name },
        ]}
      />

      <header className="flex items-start gap-3.5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md ${tint.soft} ${tint.text}`}
        >
          <ToolIcon name={tool.icon} className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-text">
            {tool.name}
          </h1>
          <p className="text-sm text-muted">{tool.description}</p>
        </div>
      </header>

      <StatusBanner
        variant="info"
        message="This tool is being redesigned. You're using the current version below."
      />

      {renderWorkspace()}
    </div>
  );
}
