import type { Metadata } from "next";
import { FoldersClient } from "@/app/(app)/folders/FoldersClient";

export const metadata: Metadata = {
  title: "Folders · DocumentHub",
};

export default function FoldersPage() {
  return <FoldersClient />;
}
