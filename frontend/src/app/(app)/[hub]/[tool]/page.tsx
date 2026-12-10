import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ToolWrapperClient } from "@/app/(app)/[hub]/[tool]/ToolWrapperClient";
import { getToolByRoute } from "@/lib/tools";

interface ToolRouteParams {
  params: Promise<{ hub: string; tool: string }>;
}

export async function generateMetadata({
  params,
}: ToolRouteParams): Promise<Metadata> {
  const { hub, tool: toolSlug } = await params;
  const tool = getToolByRoute(`/${hub}/${toolSlug}`);
  if (!tool) {
    return { title: "Not Found · DocumentHub" };
  }
  return {
    title: `${tool.name} · DocumentHub`,
  };
}

export default async function ToolWrapperPage({ params }: ToolRouteParams) {
  const { hub, tool: toolSlug } = await params;
  const tool = getToolByRoute(`/${hub}/${toolSlug}`);
  if (!tool) {
    notFound();
  }

  return <ToolWrapperClient tool={tool} />;
}
