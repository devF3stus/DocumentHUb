import { getExtension, type FileAcceptSpec } from "@/lib/files";

export type HubId = "ocr" | "pdf" | "convert" | "ai" | "workflows";

export type ToolIconName =
  | "scan"
  | "file-search"
  | "file-text"
  | "layers"
  | "scissors"
  | "file-plus"
  | "trash"
  | "arrow-up-down"
  | "rotate-cw"
  | "minimize"
  | "image"
  | "lock"
  | "unlock"
  | "refresh-cw"
  | "file-code"
  | "file-output"
  | "sparkles"
  | "tag"
  | "list-checks"
  | "file-signature"
  | "git-compare"
  | "list-ordered"
  | "workflow";

export interface Hub {
  id: HubId;
  name: string;
  shortName: string;
  description: string;
  route: string;
  icon: ToolIconName;
  tint: HubId;
  statusEndpoint?: string;
}

export interface Tool {
  id: string;
  hub: HubId;
  name: string;
  description: string;
  icon: ToolIconName;
  route: string;
  accepts: FileAcceptSpec;
  multiple: boolean;
  minFiles?: number;
  orderMatters?: boolean;
  requiresAi?: boolean;
  popularFor?: string[];
  keywords: string[];
  endpoints: string[];
}

const PDF_ACCEPT: FileAcceptSpec = {
  extensions: [".pdf"],
  mimeTypes: ["application/pdf"],
};

const DOCX_ACCEPT: FileAcceptSpec = {
  extensions: [".docx"],
  mimeTypes: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
};

const TXT_ACCEPT: FileAcceptSpec = {
  extensions: [".txt"],
  mimeTypes: ["text/plain"],
};

const IMAGE_ACCEPT: FileAcceptSpec = {
  extensions: [".png", ".jpg", ".jpeg"],
  mimeTypes: ["image/png", "image/jpeg"],
};

const OCR_ACCEPT: FileAcceptSpec = {
  extensions: [".png", ".jpg", ".jpeg", ".tiff", ".tif", ".pdf"],
  mimeTypes: ["image/png", "image/jpeg", "image/tiff", "application/pdf"],
};

const WORKFLOW_ACCEPT: FileAcceptSpec = {
  extensions: [".pdf", ".docx", ".png", ".jpg", ".jpeg", ".txt"],
  mimeTypes: [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/png",
    "image/jpeg",
    "text/plain",
  ],
};

const TEXT_OR_DOC_ACCEPT: FileAcceptSpec = {
  extensions: [".pdf", ".docx", ".txt", ".png", ".jpg", ".jpeg", ".tiff", ".tif"],
  mimeTypes: [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
    "image/png",
    "image/jpeg",
    "image/tiff",
  ],
};

// Ordered per REDESIGN.md Phase 2 specification
export const HUBS: Hub[] = [
  {
    id: "ocr",
    name: "Scan & OCR",
    shortName: "Scan",
    description: "Turn photos and scanned PDFs into editable, searchable text.",
    route: "/ocr",
    icon: "scan",
    tint: "ocr",
  },
  {
    id: "pdf",
    name: "PDF Tools",
    shortName: "PDF",
    description: "Merge, split, reorder, rotate, compress, and protect PDFs.",
    route: "/pdf",
    icon: "file-text",
    tint: "pdf",
  },
  {
    id: "convert",
    name: "Convert & Word",
    shortName: "Convert",
    description: "Convert between PDF, Word, text, HTML, and images.",
    route: "/convert",
    icon: "refresh-cw",
    tint: "convert",
  },
  {
    id: "ai",
    name: "AI Assistant",
    shortName: "AI",
    description: "Optional AI summaries, classification, comparisons, and naming.",
    route: "/ai",
    icon: "sparkles",
    tint: "ai",
    statusEndpoint: "/api/v1/ai/status",
  },
  {
    id: "workflows",
    name: "Smart Workflows",
    shortName: "Workflows",
    description: "Combine mixed documents into one organized PDF bundle.",
    route: "/workflows",
    icon: "workflow",
    tint: "workflows",
  },
];

export const TOOLS: Tool[] = [
  // PDF Tools (10)
  {
    id: "pdf-merge",
    hub: "pdf",
    name: "Merge PDFs",
    description: "Combine two or more PDF files into one document.",
    icon: "layers",
    route: "/pdf/merge",
    accepts: PDF_ACCEPT,
    multiple: true,
    minFiles: 2,
    orderMatters: true,
    popularFor: [".pdf"],
    keywords: ["combine", "join", "merge", "append", "bundle"],
    endpoints: ["/api/v1/pdf/merge"],
  },
  {
    id: "pdf-split",
    hub: "pdf",
    name: "Split PDF",
    description: "Separate a PDF into multiple files by page ranges.",
    icon: "scissors",
    route: "/pdf/split",
    accepts: PDF_ACCEPT,
    multiple: false,
    keywords: ["split", "cut", "divide", "separate", "ranges"],
    endpoints: ["/api/v1/pdf/split"],
  },
  {
    id: "pdf-extract",
    hub: "pdf",
    name: "Extract Pages",
    description: "Save only the specific pages you need into a new PDF.",
    icon: "file-plus",
    route: "/pdf/extract",
    accepts: PDF_ACCEPT,
    multiple: false,
    keywords: ["extract", "keep", "select", "pages"],
    endpoints: ["/api/v1/pdf/extract"],
  },
  {
    id: "pdf-delete",
    hub: "pdf",
    name: "Delete Pages",
    description: "Remove unwanted pages from a PDF document.",
    icon: "trash",
    route: "/pdf/delete",
    accepts: PDF_ACCEPT,
    multiple: false,
    keywords: ["delete", "remove", "remove pages", "drop", "pages"],
    endpoints: ["/api/v1/pdf/delete"],
  },
  {
    id: "pdf-rearrange",
    hub: "pdf",
    name: "Rearrange Pages",
    description: "Put the pages of your PDF into a custom order.",
    icon: "arrow-up-down",
    route: "/pdf/rearrange",
    accepts: PDF_ACCEPT,
    multiple: false,
    keywords: ["rearrange", "reorder", "sort", "move", "pages"],
    endpoints: ["/api/v1/pdf/rearrange"],
  },
  {
    id: "pdf-rotate",
    hub: "pdf",
    name: "Rotate Pages",
    description: "Turn sideways or upside-down PDF pages upright.",
    icon: "rotate-cw",
    route: "/pdf/rotate",
    accepts: PDF_ACCEPT,
    multiple: false,
    keywords: ["rotate", "turn", "turn pages", "flip", "orientation", "90", "180"],
    endpoints: ["/api/v1/pdf/rotate"],
  },
  {
    id: "pdf-compress",
    hub: "pdf",
    name: "Compress PDF",
    description: "Make your PDF smaller so it is easier to share.",
    icon: "minimize",
    route: "/pdf/compress",
    accepts: PDF_ACCEPT,
    multiple: false,
    popularFor: [".pdf"],
    keywords: ["smaller", "make smaller", "reduce size", "shrink", "compress", "optimize"],
    endpoints: ["/api/v1/pdf/compress"],
  },
  {
    id: "pdf-to-images",
    hub: "pdf",
    name: "PDF to Images",
    description: "Save every page of a PDF as PNG or JPG pictures.",
    icon: "image",
    route: "/pdf/to-images",
    accepts: PDF_ACCEPT,
    multiple: false,
    keywords: ["png", "jpg", "jpeg", "picture", "render", "export images"],
    endpoints: ["/api/v1/pdf/to-images"],
  },
  {
    id: "pdf-protect",
    hub: "pdf",
    name: "Protect PDF",
    description: "Lock a PDF with an AES-256 password.",
    icon: "lock",
    route: "/pdf/protect",
    accepts: PDF_ACCEPT,
    multiple: false,
    keywords: ["password", "lock", "encrypt", "secure", "protect"],
    endpoints: ["/api/v1/pdf/protect"],
  },
  {
    id: "pdf-unlock",
    hub: "pdf",
    name: "Unlock PDF",
    description: "Remove password protection when you know the password.",
    icon: "unlock",
    route: "/pdf/unlock",
    accepts: PDF_ACCEPT,
    multiple: false,
    keywords: ["password", "unlock", "decrypt", "remove password"],
    endpoints: ["/api/v1/pdf/unlock"],
  },

  // Convert & Word (9 — ordered with most common first)
  {
    id: "convert-pdf-to-docx",
    hub: "convert",
    name: "PDF to DOCX",
    description: "Turn a digital PDF into an editable Word document.",
    icon: "file-text",
    route: "/convert/pdf-to-docx",
    accepts: PDF_ACCEPT,
    multiple: false,
    popularFor: [".pdf"],
    keywords: ["word", "docx", "pdf", "pdf to word", "editable", "convert"],
    endpoints: ["/api/v1/convert/pdf-to-docx"],
  },
  {
    id: "convert-docx-to-pdf",
    hub: "convert",
    name: "DOCX to PDF",
    description: "Convert a Word document into a clean PDF.",
    icon: "file-output",
    route: "/convert/docx-to-pdf",
    accepts: DOCX_ACCEPT,
    multiple: false,
    popularFor: [".docx"],
    keywords: ["word", "docx", "pdf", "word to pdf", "convert", "export"],
    endpoints: ["/api/v1/convert/docx-to-pdf"],
  },
  {
    id: "convert-images-to-pdf",
    hub: "convert",
    name: "Images to PDF",
    description: "Combine one or more PNG or JPG photos into a PDF.",
    icon: "image",
    route: "/convert/images-to-pdf",
    accepts: IMAGE_ACCEPT,
    multiple: true,
    minFiles: 1,
    orderMatters: true,
    popularFor: [".png", ".jpg", ".jpeg"],
    keywords: ["combine", "join", "png", "jpg", "jpg to pdf", "photo", "pdf"],
    endpoints: ["/api/v1/convert/images-to-pdf"],
  },
  {
    id: "word-merge",
    hub: "convert",
    name: "Merge DOCX",
    description: "Combine two or more Word documents into one file.",
    icon: "layers",
    route: "/convert/merge-docx",
    accepts: DOCX_ACCEPT,
    multiple: true,
    minFiles: 2,
    orderMatters: true,
    keywords: ["combine", "join", "word", "docx", "merge"],
    endpoints: ["/api/v1/word/merge"],
  },
  {
    id: "convert-docx-to-txt",
    hub: "convert",
    name: "DOCX to TXT",
    description: "Extract plain text and tables from a Word file.",
    icon: "file-text",
    route: "/convert/docx-to-txt",
    accepts: DOCX_ACCEPT,
    multiple: false,
    keywords: ["word", "txt", "plain text", "extract"],
    endpoints: ["/api/v1/convert/docx-to-txt"],
  },
  {
    id: "convert-docx-to-html",
    hub: "convert",
    name: "DOCX to HTML",
    description: "Convert a Word document into clean web HTML.",
    icon: "file-code",
    route: "/convert/docx-to-html",
    accepts: DOCX_ACCEPT,
    multiple: false,
    keywords: ["word", "html", "web", "convert"],
    endpoints: ["/api/v1/convert/docx-to-html"],
  },
  {
    id: "convert-txt-to-docx",
    hub: "convert",
    name: "TXT to DOCX",
    description: "Wrap a plain text file into a formatted Word document.",
    icon: "file-plus",
    route: "/convert/txt-to-docx",
    accepts: TXT_ACCEPT,
    multiple: false,
    popularFor: [".txt"],
    keywords: ["text", "word", "docx", "convert"],
    endpoints: ["/api/v1/convert/txt-to-docx"],
  },
  {
    id: "convert-txt-to-pdf",
    hub: "convert",
    name: "TXT to PDF",
    description: "Render a plain text file into an A4 PDF.",
    icon: "file-output",
    route: "/convert/txt-to-pdf",
    accepts: TXT_ACCEPT,
    multiple: false,
    keywords: ["text", "pdf", "convert"],
    endpoints: ["/api/v1/convert/txt-to-pdf"],
  },
  {
    id: "word-generate",
    hub: "convert",
    name: "Generate DOCX",
    description: "Create a brand-new Word document from a title and text.",
    icon: "file-plus",
    route: "/convert/generate-docx",
    accepts: { extensions: [], mimeTypes: [] },
    multiple: false,
    keywords: ["create", "write", "word", "docx", "generate"],
    endpoints: ["/api/v1/word/generate"],
  },

  // Scan & OCR (2)
  {
    id: "ocr-scan",
    hub: "ocr",
    name: "Scan & Extract Text",
    description: "Read printed text from photos or scanned PDFs and export.",
    icon: "scan",
    route: "/ocr/scan",
    accepts: OCR_ACCEPT,
    multiple: true,
    popularFor: [".png", ".jpg", ".jpeg", ".tiff", ".tif"],
    keywords: ["scan", "ocr", "photo to text", "image to text", "camera", "tiff"],
    endpoints: ["/api/v1/ocr/extract", "/api/v1/ocr/export"],
  },
  {
    id: "ocr-searchable-pdf",
    hub: "ocr",
    name: "Searchable PDF",
    description: "Add an invisible selectable text layer to a scanned PDF or image.",
    icon: "file-search",
    route: "/ocr/searchable-pdf",
    accepts: OCR_ACCEPT,
    multiple: false,
    keywords: ["scan", "ocr", "searchable", "selectable text", "pdf"],
    endpoints: ["/api/v1/ocr/searchable-pdf"],
  },

  // AI Assistant (6)
  {
    id: "ai-summarize",
    hub: "ai",
    name: "Summarize Document",
    description: "Get a concise summary and key bullet points.",
    icon: "sparkles",
    route: "/ai/summarize",
    accepts: TEXT_OR_DOC_ACCEPT,
    multiple: false,
    requiresAi: true,
    popularFor: [".pdf", ".txt"],
    keywords: ["summary", "summarize", "tldr", "key points", "ai", "brief"],
    endpoints: ["/api/v1/ai/summarize"],
  },
  {
    id: "ai-extract",
    hub: "ai",
    name: "Extract Information",
    description: "Pull out names, dates, and monetary amounts automatically.",
    icon: "list-checks",
    route: "/ai/extract",
    accepts: TEXT_OR_DOC_ACCEPT,
    multiple: false,
    requiresAi: true,
    keywords: ["extract", "dates", "amounts", "entities", "ai"],
    endpoints: ["/api/v1/ai/extract"],
  },
  {
    id: "ai-compare",
    hub: "ai",
    name: "Compare 2 Documents",
    description: "Spot similarities, differences, and inconsistencies.",
    icon: "git-compare",
    route: "/ai/compare",
    accepts: TEXT_OR_DOC_ACCEPT,
    multiple: true,
    minFiles: 2,
    requiresAi: true,
    keywords: ["compare", "diff", "differences", "inconsistencies", "ai"],
    endpoints: ["/api/v1/ai/compare"],
  },
  {
    id: "ai-suggest-filename",
    hub: "ai",
    name: "Suggest Filename",
    description: "Get clean, descriptive filename ideas for a document.",
    icon: "file-signature",
    route: "/ai/suggest-filename",
    accepts: TEXT_OR_DOC_ACCEPT,
    multiple: false,
    requiresAi: true,
    keywords: ["rename", "filename", "name", "ai"],
    endpoints: ["/api/v1/ai/suggest-filename"],
  },
  {
    id: "ai-classify",
    hub: "ai",
    name: "Classify Document",
    description: "Identify whether a document is a CV, invoice, ID, or letter.",
    icon: "tag",
    route: "/ai/classify",
    accepts: TEXT_OR_DOC_ACCEPT,
    multiple: false,
    requiresAi: true,
    keywords: ["classify", "category", "type", "detect", "ai"],
    endpoints: ["/api/v1/ai/classify"],
  },
  {
    id: "ai-suggest-order",
    hub: "ai",
    name: "Suggest Document Order",
    description: "Recommend the best sequence for a bundle of documents.",
    icon: "list-ordered",
    route: "/ai/suggest-order",
    accepts: TEXT_OR_DOC_ACCEPT,
    multiple: true,
    minFiles: 2,
    requiresAi: true,
    keywords: ["order", "sequence", "sort", "bundle", "ai"],
    endpoints: ["/api/v1/ai/suggest-order"],
  },

  // Smart Workflows (1)
  {
    id: "workflows-combine",
    hub: "workflows",
    name: "Combine Mixed Documents",
    description: "Upload PDFs, Word files, and images, order them, and merge.",
    icon: "workflow",
    route: "/workflows",
    accepts: WORKFLOW_ACCEPT,
    multiple: true,
    minFiles: 2,
    orderMatters: true,
    keywords: ["combine", "bundle", "workflow", "batch", "mixed", "merge"],
    endpoints: [
      "/api/v1/workflows/analyze",
      "/api/v1/workflows/build",
      "/api/v1/workflows/jobs/{job_id}",
      "/api/v1/workflows/jobs/{job_id}/download",
    ],
  },
];

export function getHub(id: HubId): Hub | undefined {
  return HUBS.find((h) => h.id === id);
}

export function getTool(id: string): Tool | undefined {
  return TOOLS.find((t) => t.id === id);
}

export function getToolsByHub(hubId: HubId): Tool[] {
  return TOOLS.filter((t) => t.hub === hubId);
}

export function getToolByRoute(route: string): Tool | undefined {
  return TOOLS.find((t) => t.route === route);
}

export interface GroupedTools {
  hub: Hub;
  tools: Tool[];
}

export function getToolsForFile(
  file: File | { name: string; type: string }
): GroupedTools[] {
  const ext = getExtension(file.name);
  const mime = (file.type ?? "").toLowerCase().trim();

  const matching = TOOLS.filter((tool) => {
    if (ext && tool.accepts.extensions.some((e) => e.toLowerCase() === ext)) {
      return true;
    }
    if (!ext && mime && tool.accepts.mimeTypes.some((m) => m.toLowerCase() === mime)) {
      return true;
    }
    // Also match by MIME if extension didn't match but MIME is valid
    if (mime && tool.accepts.mimeTypes.some((m) => m.toLowerCase() === mime)) {
      return true;
    }
    return false;
  });

  const grouped: GroupedTools[] = [];
  for (const hub of HUBS) {
    const hubTools = matching.filter((t) => t.hub === hub.id);
    if (hubTools.length > 0) {
      grouped.push({ hub, tools: hubTools });
    }
  }
  return grouped;
}

export function searchTools(query: string): Tool[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const scored: { tool: Tool; rank: number }[] = [];
  for (const tool of TOOLS) {
    const name = tool.name.toLowerCase();
    const desc = tool.description.toLowerCase();
    const keywords = tool.keywords.map((k) => k.toLowerCase());

    if (name === q) {
      scored.push({ tool, rank: 1 });
    } else if (name.includes(q)) {
      scored.push({ tool, rank: 2 });
    } else if (keywords.some((k) => k.includes(q) || q.includes(k))) {
      scored.push({ tool, rank: 3 });
    } else if (desc.includes(q)) {
      scored.push({ tool, rank: 4 });
    }
  }

  scored.sort((a, b) => a.rank - b.rank || a.tool.name.localeCompare(b.tool.name));
  return scored.map((item) => item.tool);
}
