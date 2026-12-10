import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HubPageClient } from "@/app/(app)/[hub]/HubPageClient";
import { getHub, type HubId } from "@/lib/tools";

interface HubRouteParams {
  params: Promise<{ hub: string }>;
}

export async function generateMetadata({
  params,
}: HubRouteParams): Promise<Metadata> {
  const { hub: hubSlug } = await params;
  const hub = getHub(hubSlug as HubId);
  if (!hub) {
    return { title: "Not Found · DocumentHub" };
  }
  return {
    title: `${hub.name} · DocumentHub`,
  };
}

export default async function HubPage({ params }: HubRouteParams) {
  const { hub: hubSlug } = await params;
  const hub = getHub(hubSlug as HubId);
  if (!hub) {
    notFound();
  }

  return <HubPageClient hub={hub} />;
}
