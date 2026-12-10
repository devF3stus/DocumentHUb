import type { Metadata } from "next";
import { ToolsCatalogClient } from "@/app/(app)/tools/ToolsCatalogClient";

export const metadata: Metadata = {
  title: "All Tools · DocumentHub",
};

export default function ToolsCatalogPage() {
  return <ToolsCatalogClient />;
}
