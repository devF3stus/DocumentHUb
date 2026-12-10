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

export async function postConvertForm(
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
    const rawDetail =
      typeof errBody.detail === "string" && errBody.detail.trim()
        ? errBody.detail
        : `Conversion failed (HTTP ${res.status})`;
    const detail =
      res.status === 503
        ? `This conversion isn't available on the server right now. ${rawDetail}`
        : rawDetail;
    throw new ApiError(res.status, detail);
  }

  const blob = await res.blob();
  const filename = parseFilename(
    res.headers.get("content-disposition"),
    fallbackFilename
  );
  return { blob, filename };
}

export async function docxToPdf(
  file: File,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  return postConvertForm(
    "/api/v1/convert/docx-to-pdf",
    formData,
    "converted.pdf",
    signal
  );
}

export async function pdfToDocx(
  file: File,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  return postConvertForm(
    "/api/v1/convert/pdf-to-docx",
    formData,
    "converted.docx",
    signal
  );
}

export async function docxToTxt(
  file: File,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  return postConvertForm(
    "/api/v1/convert/docx-to-txt",
    formData,
    "extracted.txt",
    signal
  );
}

export async function docxToHtml(
  file: File,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  return postConvertForm(
    "/api/v1/convert/docx-to-html",
    formData,
    "converted.html",
    signal
  );
}

export async function txtToDocx(
  file: File,
  title?: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  if (title && title.trim()) formData.append("title", title.trim());
  return postConvertForm(
    "/api/v1/convert/txt-to-docx",
    formData,
    "converted.docx",
    signal
  );
}

export async function txtToPdf(
  file: File,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("file", file);
  return postConvertForm(
    "/api/v1/convert/txt-to-pdf",
    formData,
    "converted.pdf",
    signal
  );
}

export async function imagesToPdf(
  files: File[],
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  files.forEach((f) => formData.append("files", f));
  return postConvertForm(
    "/api/v1/convert/images-to-pdf",
    formData,
    "images.pdf",
    signal
  );
}

export async function mergeDocx(
  files: File[],
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  files.forEach((f) => formData.append("files", f));
  return postConvertForm(
    "/api/v1/word/merge",
    formData,
    "merged.docx",
    signal
  );
}

export async function generateDocx(
  text: string,
  title?: string,
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const formData = new FormData();
  formData.append("text", text);
  if (title && title.trim()) formData.append("title", title.trim());
  return postConvertForm(
    "/api/v1/word/generate",
    formData,
    "generated.docx",
    signal
  );
}
