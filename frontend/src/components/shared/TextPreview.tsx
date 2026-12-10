"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

const MAX_DISPLAY_CHARS = 200_000;

export interface TextPreviewProps {
  text: string;
  label?: string;
}

export function TextPreview({
  text,
  label = "Text preview",
}: TextPreviewProps) {
  const [copied, setCopied] = useState(false);

  const isTruncated = text.length > MAX_DISPLAY_CHARS;
  const displayed = isTruncated ? text.slice(0, MAX_DISPLAY_CHARS) : text;
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs text-muted">
          <span className="font-semibold text-text">{label}</span>
          <span>
            {wordCount.toLocaleString()} {wordCount === 1 ? "word" : "words"} &middot;{" "}
            {text.length.toLocaleString()} chars
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span aria-live="polite" className="text-xs font-medium text-success">
            {copied ? "Copied" : ""}
          </span>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={
              copied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )
            }
            onClick={() => {
              void handleCopy();
            }}
          >
            Copy text
          </Button>
        </div>
      </div>

      <div className="max-h-72 overflow-y-auto rounded-sm border border-border bg-surface-2 p-3.5 text-sm text-text whitespace-pre-wrap break-words leading-relaxed">
        {displayed || "No text content."}
      </div>

      {isTruncated && (
        <p className="text-xs text-muted">
          Preview truncated at 200,000 characters. Your download contains the full text.
        </p>
      )}
    </div>
  );
}
