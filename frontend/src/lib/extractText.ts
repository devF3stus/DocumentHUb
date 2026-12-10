import { docxToTxt } from "@/features/convert/api";
import { extractOcrText } from "@/features/ocr/api";
import { getExtension } from "@/lib/files";
import { normalizeImageOrientation } from "@/lib/imageOrientation";

export type TextExtractionSource =
  | "local-txt"
  | "local-pdf"
  | "docx-convert"
  | "ocr";

export interface ExtractTextOptions {
  signal?: AbortSignal;
  forceOcr?: boolean;
  language?: string;
  preprocess?: boolean;
}

export interface ExtractTextResult {
  text: string;
  source: TextExtractionSource;
  pageCount?: number;
  confidence?: number;
  needsOcr?: boolean;
  warnings: string[];
}

export class EncryptedPdfError extends Error {
  constructor(
    message = "This PDF is password-protected. Unlock it first with Unlock PDF."
  ) {
    super(message);
    this.name = "EncryptedPdfError";
  }
}

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".tiff", ".tif"]);
const SCANNED_CHARS_PER_PAGE_THRESHOLD = 50;

function checkAbort(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException("The operation was aborted.", "AbortError");
  }
}

function decodeTextBuffer(buffer: ArrayBuffer): {
  text: string;
  warnings: string[];
} {
  const warnings: string[] = [];
  const bytes = new Uint8Array(buffer);
  let text = "";

  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("windows-1252").decode(bytes);
    warnings.push(
      "This text file wasn't UTF-8 encoded, so some special characters may look different."
    );
  }

  if (/[\uFFFD\u0000-\u0008\u000E-\u001F]/.test(text)) {
    warnings.push(
      "Some characters in this file look garbled. Check the extracted text before sending."
    );
  }

  return { text, warnings };
}

export async function extractDocumentText(
  file: File,
  options: ExtractTextOptions = {}
): Promise<ExtractTextResult> {
  const { signal, forceOcr = false, language = "eng", preprocess = true } =
    options;
  checkAbort(signal);

  const ext = getExtension(file.name);

  if (ext === ".txt" || file.type === "text/plain") {
    const buffer = await file.arrayBuffer();
    checkAbort(signal);
    const { text, warnings } = decodeTextBuffer(buffer);
    return {
      text,
      source: "local-txt",
      warnings,
    };
  }

  if (ext === ".pdf" || file.type === "application/pdf") {
    if (forceOcr) {
      const ocr = await extractOcrText(file, language, preprocess, signal);
      return {
        text: ocr.full_text,
        source: "ocr",
        pageCount: ocr.pages.length || undefined,
        confidence: ocr.average_confidence,
        warnings: [],
      };
    }

    const pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();

    const buffer = await file.arrayBuffer();
    checkAbort(signal);

    let pdf: Awaited<ReturnType<typeof pdfjsLib.getDocument>["promise"]> | null =
      null;
    try {
      const loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(buffer),
      });
      pdf = await loadingTask.promise;
      checkAbort(signal);

      const pageTexts: string[] = [];
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
        checkAbort(signal);
        const page = await pdf.getPage(pageNum);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        if (pageText) {
          pageTexts.push(pageText);
        }
      }

      const combined = pageTexts.join("\n\n");
      const avgCharsPerPage = combined.length / Math.max(pdf.numPages, 1);

      return {
        text: combined,
        source: "local-pdf",
        pageCount: pdf.numPages,
        needsOcr: avgCharsPerPage < SCANNED_CHARS_PER_PAGE_THRESHOLD,
        warnings: [],
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw err;
      }
      const name = err instanceof Error ? err.name : "";
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      if (name === "PasswordException" || msg.includes("password")) {
        throw new EncryptedPdfError();
      }
      throw new Error(
        "Could not read this PDF. It may be corrupted or unreadable."
      );
    } finally {
      if (pdf) {
        void pdf.cleanup();
        void (pdf as { destroy?: () => Promise<void> }).destroy?.();
      }
    }
  }

  if (
    ext === ".docx" ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const { blob } = await docxToTxt(file, signal);
    checkAbort(signal);
    const text = await blob.text();
    return {
      text,
      source: "docx-convert",
      warnings: [],
    };
  }

  if (IMAGE_EXTS.has(ext) || file.type.startsWith("image/")) {
    const normalized = await normalizeImageOrientation(file);
    checkAbort(signal);
    const ocr = await extractOcrText(normalized, language, preprocess, signal);
    return {
      text: ocr.full_text,
      source: "ocr",
      pageCount: ocr.pages.length || undefined,
      confidence: ocr.average_confidence,
      warnings: [],
    };
  }

  throw new Error(
    "Unsupported file type. Supported types: PDF, DOCX, TXT, PNG, JPG, and TIFF."
  );
}
