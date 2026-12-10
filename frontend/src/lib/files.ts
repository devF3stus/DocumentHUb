export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const rounded = value >= 10 ? value.toFixed(0) : value.toFixed(1);
  return `${rounded} ${units[unitIndex]}`;
}

export function getExtension(filename: string): string {
  const trimmed = filename.trim();
  const dotIndex = trimmed.lastIndexOf(".");
  if (dotIndex <= 0 || dotIndex === trimmed.length - 1) return "";
  return trimmed.slice(dotIndex).toLowerCase();
}

export function fileTypeLabel(filename: string, mimeType?: string): string {
  const ext = getExtension(filename);
  if (ext) return ext.slice(1).toUpperCase();
  if (mimeType) {
    const sub = mimeType.split("/")[1];
    if (sub) return sub.toUpperCase();
  }
  return "FILE";
}

export interface FileAcceptSpec {
  extensions: string[];
  mimeTypes: string[];
}

export function matchesAccept(
  file: { name: string; type?: string },
  accepts: FileAcceptSpec
): boolean {
  const ext = getExtension(file.name);
  if (ext && accepts.extensions.some((e) => e.toLowerCase() === ext)) {
    return true;
  }
  const mime = (file.type ?? "").toLowerCase().trim();
  if (mime && accepts.mimeTypes.some((m) => m.toLowerCase() === mime)) {
    return true;
  }
  return false;
}

function sanitizeBaseName(raw: string): string {
  const dot = raw.lastIndexOf(".");
  const withoutExt = dot > 0 ? raw.slice(0, dot) : raw;
  const cleaned = withoutExt
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 60);
  return cleaned || "document";
}

const TOOL_SUFFIX: Record<string, string> = {
  "pdf-merge": "merged",
  "pdf-split": "split",
  "pdf-extract": "extracted",
  "pdf-delete": "updated",
  "pdf-rearrange": "rearranged",
  "pdf-rotate": "rotated",
  "pdf-compress": "compressed",
  "pdf-to-images": "images",
  "pdf-protect": "protected",
  "pdf-unlock": "unlocked",
  "word-merge": "merged",
  "convert-images-to-pdf": "images",
};

export function getOutputFilename(
  inputFiles: File[],
  tool: { id: string },
  backendFilename?: string,
  newExtension?: string
): string {
  const fallback = backendFilename?.trim() || "document.pdf";
  const fallbackExt = getExtension(fallback).replace(".", "") || "pdf";
  const ext = (newExtension ?? fallbackExt).replace(/^\./, "").toLowerCase();

  if (inputFiles.length === 0) {
    return fallback;
  }

  const base = sanitizeBaseName(inputFiles[0].name);
  if (inputFiles.length > 1) {
    const multiSuffix = TOOL_SUFFIX[tool.id] ?? "merged";
    return `${base}-${multiSuffix}.${ext}`;
  }

  const suffix = TOOL_SUFFIX[tool.id];
  if (suffix) {
    return `${base}-${suffix}.${ext}`;
  }

  // Format conversion (e.g. report.pdf -> report.docx)
  return `${base}.${ext}`;
}
