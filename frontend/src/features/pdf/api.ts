import { ApiError, type BlobToolResult } from "@/lib/useToolRun";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

function parseFilename(
  contentDisposition: string | null,
  fallback: string
): string {
  if (!contentDisposition) return fallback;
  const match = /filename="?([^";]+)"?/i.exec(contentDisposition);
  return match?.[1]?.trim() || fallback;
}

export async function postPdfForm(
  endpoint: string,
  formData: FormData,
  fallbackFilename: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const res = await fetch(`${API_URL}${endpoint}`, {
    method: "POST",
    body: formData,
    signal,
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { detail?: string };
    const detail =
      typeof errBody.detail === "string" && errBody.detail.trim()
        ? errBody.detail
        : `Processing failed (HTTP ${res.status})`;
    throw new ApiError(res.status, detail);
  }

  const blob = await res.blob();
  const filename = parseFilename(
    res.headers.get("content-disposition"),
    fallbackFilename
  );
  return { blob, filename };
}

export function buildPdfFilename(
  originalName: string | undefined,
  suffix: string,
  ext: "pdf" | "zip"
): string {
  if (!originalName) return `document-${suffix}.${ext}`;
  const dot = originalName.lastIndexOf(".");
  const base = dot > 0 ? originalName.slice(0, dot) : originalName;
  return `${base}-${suffix}.${ext}`;
}

export async function mergePdfs(
  files: File[],
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  files.forEach((f) => formData.append("files", f));
  return postPdfForm("/api/v1/pdf/merge", formData, "merged.pdf", signal);
}

export async function splitPdf(
  file: File,
  ranges: string,
  password?: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("ranges", ranges);
  if (password) formData.append("password", password);
  return postPdfForm("/api/v1/pdf/split", formData, "split_pdfs.zip", signal);
}

export async function extractPdfPages(
  file: File,
  pages: string,
  password?: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("pages", pages);
  if (password) formData.append("password", password);
  return postPdfForm(
    "/api/v1/pdf/extract",
    formData,
    buildPdfFilename(file.name, "extracted", "pdf"),
    signal
  );
}

export async function deletePdfPages(
  file: File,
  pages: string,
  password?: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("pages", pages);
  if (password) formData.append("password", password);
  return postPdfForm(
    "/api/v1/pdf/delete",
    formData,
    buildPdfFilename(file.name, "updated", "pdf"),
    signal
  );
}

export async function rearrangePdfPages(
  file: File,
  order: string,
  password?: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("order", order);
  if (password) formData.append("password", password);
  return postPdfForm(
    "/api/v1/pdf/rearrange",
    formData,
    buildPdfFilename(file.name, "rearranged", "pdf"),
    signal
  );
}

export async function rotatePdfPages(
  file: File,
  angle: 90 | 180 | 270,
  pages?: string,
  password?: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("angle", String(angle));
  if (pages && pages.trim()) formData.append("pages", pages.trim());
  if (password) formData.append("password", password);
  return postPdfForm(
    "/api/v1/pdf/rotate",
    formData,
    buildPdfFilename(file.name, "rotated", "pdf"),
    signal
  );
}

export async function compressPdf(
  file: File,
  password?: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  if (password) formData.append("password", password);
  return postPdfForm(
    "/api/v1/pdf/compress",
    formData,
    buildPdfFilename(file.name, "compressed", "pdf"),
    signal
  );
}

export async function pdfToImages(
  file: File,
  imageFormat: "png" | "jpg",
  dpi: number = 150,
  password?: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("image_format", imageFormat);
  formData.append("dpi", String(dpi));
  if (password) formData.append("password", password);
  return postPdfForm(
    "/api/v1/pdf/to-images",
    formData,
    buildPdfFilename(file.name, "images", "zip"),
    signal
  );
}

export async function protectPdf(
  file: File,
  newPassword: string,
  currentPassword?: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("new_password", newPassword);
  if (currentPassword) formData.append("current_password", currentPassword);
  return postPdfForm(
    "/api/v1/pdf/protect",
    formData,
    buildPdfFilename(file.name, "protected", "pdf"),
    signal
  );
}

export async function unlockPdf(
  file: File,
  password: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("password", password);
  return postPdfForm(
    "/api/v1/pdf/unlock",
    formData,
    buildPdfFilename(file.name, "unlocked", "pdf"),
    signal
  );
}
