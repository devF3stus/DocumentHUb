"use client";

import { notFound } from "next/navigation";
import { TOOL_COMPONENTS } from "@/features/toolComponents";
import type { Tool } from "@/lib/tools";

export function ToolWrapperClient({ tool }: { tool: Tool }) {
  const RedesignedTool = TOOL_COMPONENTS[tool.id];
  if (!RedesignedTool) {
    notFound();
  }
  return <RedesignedTool tool={tool} />;
}
