import { notFound } from "next/navigation";
import { DevPreviewClient } from "@/app/dev/components/DevPreviewClient";

export default function DevComponentsPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <DevPreviewClient />;
}
