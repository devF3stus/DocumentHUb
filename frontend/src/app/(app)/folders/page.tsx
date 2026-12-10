import { FolderOpen } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/Feedback";

export const metadata: Metadata = {
  title: "Folders · DocumentHub",
};

export default function FoldersPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-text">Folders</h1>
      <EmptyState
        icon={<FolderOpen className="h-6 w-6" />}
        title="Folders are coming soon"
        message="For now, find your files under Recent Documents on Home."
        actions={[{ label: "Go to Home", href: "/", variant: "primary" }]}
      />
    </div>
  );
}
