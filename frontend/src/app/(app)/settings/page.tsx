import type { Metadata } from "next";
import { SettingsClient } from "@/app/(app)/settings/SettingsClient";

export const metadata: Metadata = {
  title: "Settings · DocumentHub",
};

export default function SettingsPage() {
  return <SettingsClient />;
}
