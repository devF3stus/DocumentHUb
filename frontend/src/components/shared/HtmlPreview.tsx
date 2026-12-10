"use client";

import { Code2, Eye } from "lucide-react";
import { useState } from "react";
import { TextPreview } from "@/components/shared/TextPreview";
import { Button } from "@/components/ui/Button";

export interface HtmlPreviewProps {
  html: string;
}

export function HtmlPreview({ html }: HtmlPreviewProps) {
  const [showSource, setShowSource] = useState(false);

  const srcDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:system-ui,-apple-system,sans-serif;background:#ffffff;color:#0f172a;padding:16px;margin:0;line-height:1.6;word-wrap:break-word}img{max-width:100%;height:auto}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left}</style></head><body>${html}</body></html>`;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text">
          Sandboxed HTML Preview
        </span>
        <Button
          size="sm"
          variant="secondary"
          leftIcon={
            showSource ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <Code2 className="h-3.5 w-3.5" />
            )
          }
          onClick={() => setShowSource((v) => !v)}
        >
          {showSource ? "View rendered" : "View source"}
        </Button>
      </div>

      {showSource ? (
        <TextPreview text={html} label="HTML source" />
      ) : (
        <iframe
          title="Converted HTML document preview"
          sandbox=""
          srcDoc={srcDoc}
          className="h-80 w-full rounded-sm border border-border bg-on-primary"
        />
      )}
    </div>
  );
}
