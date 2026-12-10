"use client";

import { ScanLine } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const SCAN_VISIBLE_ROUTES = new Set(["/", "/folders", "/ocr"]);

export function ScanButton() {
  const pathname = usePathname();
  if (!SCAN_VISIBLE_ROUTES.has(pathname)) {
    return null;
  }

  return (
    <Link
      href="/ocr/scan"
      aria-label="Scan a document"
      className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:right-6 lg:bottom-6 z-30 inline-flex min-h-14 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-on-primary shadow-float transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    >
      <ScanLine aria-hidden="true" className="h-5 w-5" />
      <span>Scan</span>
    </Link>
  );
}
