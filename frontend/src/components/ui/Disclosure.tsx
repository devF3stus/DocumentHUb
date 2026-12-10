"use client";

import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";

export interface DisclosureProps {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

export function Disclosure({
  title,
  defaultOpen = false,
  children,
}: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-md border border-border bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full min-h-11 items-center justify-between px-4 py-2.5 text-left text-xs font-semibold text-text transition-colors hover:bg-surface-2 rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      >
        <span>{title}</span>
        <ChevronDown
          className={`h-4 w-4 text-muted transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        <div className="border-t border-border px-4 py-3 text-sm text-text">
          {children}
        </div>
      )}
    </div>
  );
}
