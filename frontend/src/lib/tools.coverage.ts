import { HUBS, TOOLS } from "@/lib/tools";

export interface NonToolEndpoint {
  endpoint: string;
  location: "header" | "settings" | "hub banner";
  purpose: string;
}

export const NON_TOOL_ENDPOINTS: NonToolEndpoint[] = [
  {
    endpoint: "/health",
    location: "header",
    purpose: "Backend health status dot (and full diagnostics in Settings)",
  },
  {
    endpoint: "/api/v1/auth/me",
    location: "header",
    purpose: "Guest / authenticated session indicator (and account details in Settings)",
  },
  {
    endpoint: "/api/v1/uploads/validate",
    location: "settings",
    purpose: "Secure File Upload Validator diagnostic utility",
  },
  {
    endpoint: "/api/v1/ai/status",
    location: "hub banner",
    purpose: "AI provider availability & privacy disclosure in AI Hub & Settings",
  },
];

export const ALL_DOCUMENTED_ENDPOINTS: string[] = [
  // System & Diagnostics
  "/health",
  "/api/v1/auth/me",
  "/api/v1/uploads/validate",
  // PDF Tools (10)
  "/api/v1/pdf/merge",
  "/api/v1/pdf/split",
  "/api/v1/pdf/extract",
  "/api/v1/pdf/delete",
  "/api/v1/pdf/rearrange",
  "/api/v1/pdf/rotate",
  "/api/v1/pdf/compress",
  "/api/v1/pdf/to-images",
  "/api/v1/pdf/protect",
  "/api/v1/pdf/unlock",
  // Convert & Word (9)
  "/api/v1/convert/docx-to-pdf",
  "/api/v1/convert/pdf-to-docx",
  "/api/v1/convert/docx-to-txt",
  "/api/v1/convert/docx-to-html",
  "/api/v1/convert/txt-to-docx",
  "/api/v1/convert/txt-to-pdf",
  "/api/v1/convert/images-to-pdf",
  "/api/v1/word/merge",
  "/api/v1/word/generate",
  // Scan & OCR (3)
  "/api/v1/ocr/extract",
  "/api/v1/ocr/export",
  "/api/v1/ocr/searchable-pdf",
  // AI Assistant (7)
  "/api/v1/ai/status",
  "/api/v1/ai/summarize",
  "/api/v1/ai/classify",
  "/api/v1/ai/extract",
  "/api/v1/ai/suggest-filename",
  "/api/v1/ai/compare",
  "/api/v1/ai/suggest-order",
  // Smart Workflows (4)
  "/api/v1/workflows/analyze",
  "/api/v1/workflows/build",
  "/api/v1/workflows/jobs/{job_id}",
  "/api/v1/workflows/jobs/{job_id}/download",
];

/**
 * Returns any documented endpoint from REDESIGN.md Section 2 that is missing
 * from both the tool registry and the non-tool endpoint list.
 */
export function verifyCoverage(): string[] {
  const registered = new Set<string>();
  for (const tool of TOOLS) {
    for (const ep of tool.endpoints) {
      registered.add(ep);
    }
  }
  for (const hub of HUBS) {
    if (hub.statusEndpoint) {
      registered.add(hub.statusEndpoint);
    }
  }
  for (const nonTool of NON_TOOL_ENDPOINTS) {
    registered.add(nonTool.endpoint);
  }

  return ALL_DOCUMENTED_ENDPOINTS.filter((ep) => !registered.has(ep));
}
