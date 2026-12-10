import type { Metadata } from "next";
import { HomeClient } from "@/app/(app)/HomeClient";

export const metadata: Metadata = {
  title: "Home · DocumentHub",
};

export default function HomePage() {
  return <HomeClient />;
}
