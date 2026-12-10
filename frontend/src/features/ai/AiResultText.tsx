"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";

export interface AiResultTextProps {
  title?: string;
  text: string;
  downloadFilename?: string;
  extraActions?: ReactNode;
}

interface TextBlock {
  type: "paragraph" | "ul" | "ol";
  items: string[];
}

function parseTextBlocks(raw: string): TextBlock[] {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const blocks: TextBlock[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (/^[-*]\s+/.test(trimmed)) {
      const content = trimmed.replace(/^[-*]\s+/, "");
      const last = blocks[blocks.length - 1];
      if (last?.type === "ul") {
        last.items.push(content);
      } else {
        blocks.push({ type: "ul", items: [content] });
      }
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const content = trimmed.replace(/^\d+\.\s+/, "");
      const last = blocks[blocks.length - 1];
      if (last?.type === "ol") {
        last.items.push(content);
      } else {
        blocks.push({ type: "ol", items: [content] });
      }
      continue;
    }

    const last = blocks[blocks.length - 1];
    if (last?.type === "paragraph") {
      last.items.push(trimmed);
    } else {
      blocks.push({ type: "paragraph", items: [trimmed] });
    }
  }

  return blocks;
}

export function AiResultText({
  title,
  text,
  downloadFilename = "ai-result.txt",
  extraActions,
}: AiResultTextProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = downloadFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const blocks = parseTextBlocks(text);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {title ? (
          <h2 className="text-sm font-bold tracking-tight text-text">
            {title}
          </h2>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleCopy}
            leftIcon={
              copied ? (
                <Check className="h-4 w-4 text-success" />
              ) : (
                <Copy className="h-4 w-4" />
              )
            }
          >
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownloadTxt}
            leftIcon={<Download className="h-4 w-4" />}
          >
            Download .txt
          </Button>
          {extraActions}
        </div>
      </div>

      <span className="sr-only" aria-live="polite">
        {copied ? "Copied to clipboard" : ""}
      </span>

      <div className="rounded-sm border border-border bg-surface-2 p-4 space-y-3 text-sm text-text leading-relaxed">
        {blocks.length === 0 ? (
          <p className="text-muted">No text returned.</p>
        ) : (
          blocks.map((block, index) => {
            if (block.type === "ul") {
              return (
                <ul key={index} className="list-disc pl-5 space-y-1">
                  {block.items.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              );
            }
            if (block.type === "ol") {
              return (
                <ol key={index} className="list-decimal pl-5 space-y-1">
                  {block.items.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ol>
              );
            }
            return (
              <p key={index} className="whitespace-pre-wrap">
                {block.items.join("\n")}
              </p>
            );
          })
        )}
      </div>
    </div>
  );
}
