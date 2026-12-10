import { ApiError, type BlobToolResult } from "@/lib/useToolRun";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export interface OcrPage {
  page_number: number;
  text: string;
  confidence: number;
}

export interface OcrExtractResponse {
  language: string;
  average_confidence: number;
  full_text: string;
  pages: OcrPage[];
}

function formatOcrError(status: number, rawDetail?: string): string {
  const detail = rawDetail?.trim() || `OCR request failed (HTTP ${status})`;
  if (status === 503) {
    return `Text recognition isn't available on the server right now. ${detail}`;
  }
  if (status === 400) {
    return `${detail} Try a different file.`;
  }
  return detail;
}

function parseFilename(
  contentDisposition: string | null,
  fallback: string
): string {
  if (!contentDisposition) return fallback;
  const match = /filename="?([^";]+)"?/i.exec(contentDisposition);
  return match?.[1]?.trim() || fallback;
}

export async function extractOcrText(
  file: File,
  language: string = "eng",
  preprocess: boolean = true,
  signal?: AbortSignal
): Promise<OcrExtractResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("language", language);
  formData.append("preprocess", String(preprocess));

  const res = await fetch(`${API_URL}/api/v1/ocr/extract`, {
    method: "POST",
    body: formData,
    signal,
  });

  const body = (await res.json().catch(() => ({}))) as Partial<OcrExtractResponse> & {
    detail?: string;
  };
  if (!res.ok) {
    throw new ApiError(res.status, formatOcrError(res.status, body.detail));
  }

  return body as OcrExtractResponse;
}

export async function exportOcrText(
  text: string,
  exportFormat: "txt" | "docx",
  title?: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("text", text);
  formData.append("export_format", exportFormat);
  if (title && title.trim()) formData.append("title", title.trim());

  const res = await fetch(`${API_URL}/api/v1/ocr/export`, {
    method: "POST",
    body: formData,
    signal,
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new ApiError(res.status, formatOcrError(res.status, errBody.detail));
  }

  const fallback = exportFormat === "txt" ? "ocr_result.txt" : "ocr_result.docx";
  return {
    blob: await res.blob(),
    filename: parseFilename(res.headers.get("content-disposition"), fallback),
  };
}

export async function createSearchablePdf(
  file: File,
  language: string = "eng",
  preprocess: boolean = true,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("language", language);
  formData.append("preprocess", String(preprocess));

  const res = await fetch(`${API_URL}/api/v1/ocr/searchable-pdf`, {
    method: "POST",
    body: formData,
    signal,
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new ApiError(res.status, formatOcrError(res.status, errBody.detail));
  }

  return {
    blob: await res.blob(),
    filename: parseFilename(
      res.headers.get("content-disposition"),
      "searchable.pdf"
    ),
  };
}
