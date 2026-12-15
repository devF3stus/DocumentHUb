import {
  getAiIdentityHeaders,
  persistGuestTokenFromResponse,
} from "@/features/ai/aiHeaders";
import { refreshAiStatus } from "@/lib/hooks/useAiStatus";
import { ApiError } from "@/lib/useToolRun";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export interface SummaryResult {
  summary: string;
  key_points: string[];
  model_used: string;
  truncated: boolean;
}

export interface ClassificationResult {
  category: string;
  confidence: number;
  reasoning: string;
  model_used: string;
}

export interface ExtractionResult {
  document_type: string;
  entities: string[];
  dates: string[];
  amounts: string[];
  model_used: string;
}

export interface FilenameSuggestionResult {
  suggested_filename: string;
  alternatives: string[];
  model_used: string;
}

export interface ComparisonResult {
  similarities: string[];
  differences: string[];
  inconsistencies: string[];
  model_used: string;
}

export interface DocumentOrderInput {
  id: string;
  filename: string;
  summary_or_snippet: string;
}

export interface OrderedDocumentItem {
  id: string;
  filename: string;
  position: number;
  reason: string;
}

export interface OrderSuggestionResult {
  ordered_documents: OrderedDocumentItem[];
  rationale: string;
  model_used: string;
}

function formatAiErrorDetail(status: number, rawDetail: string): string {
  if (status === 429 || status === 503) {
    if (rawDetail) return rawDetail;
    return status === 429
      ? "Too many AI requests right now. Please wait a moment and try again."
      : "AI isn't available right now.";
  }
  const normalized = rawDetail.toLowerCase();
  if (normalized.includes("timed out") || normalized.includes("timeout")) {
    return "This took too long. Try a shorter document.";
  }
  return rawDetail || `AI request failed (HTTP ${status})`;
}

export async function postAiJson<TResponse>(
  endpoint: string,
  payload: unknown,
  signal?: AbortSignal
): Promise<TResponse> {
  try {
    const identityHeaders = await getAiIdentityHeaders();
    const res = await fetch(`${API_URL}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...identityHeaders,
      },
      body: JSON.stringify(payload),
      signal,
    });
    persistGuestTokenFromResponse(res);

    const body = (await res.json().catch(() => ({}))) as { detail?: string };
    if (!res.ok) {
      const rawDetail =
        typeof body.detail === "string" && body.detail.trim()
          ? body.detail.trim()
          : "";
      throw new ApiError(res.status, formatAiErrorDetail(res.status, rawDetail));
    }

    return body as TResponse;
  } finally {
    refreshAiStatus();
  }
}

export async function summarizeDocument(
  text: string,
  signal?: AbortSignal
): Promise<SummaryResult> {
  return postAiJson<SummaryResult>("/api/v1/ai/summarize", { text }, signal);
}

export async function classifyDocument(
  text: string,
  signal?: AbortSignal
): Promise<ClassificationResult> {
  return postAiJson<ClassificationResult>("/api/v1/ai/classify", { text }, signal);
}

export async function extractInformation(
  text: string,
  signal?: AbortSignal
): Promise<ExtractionResult> {
  return postAiJson<ExtractionResult>("/api/v1/ai/extract", { text }, signal);
}

export async function suggestFilename(
  text: string,
  currentFilename = "",
  signal?: AbortSignal
): Promise<FilenameSuggestionResult> {
  return postAiJson<FilenameSuggestionResult>(
    "/api/v1/ai/suggest-filename",
    { text, current_filename: currentFilename },
    signal
  );
}

export async function compareDocuments(
  textA: string,
  textB: string,
  signal?: AbortSignal
): Promise<ComparisonResult> {
  return postAiJson<ComparisonResult>(
    "/api/v1/ai/compare",
    { text_a: textA, text_b: textB },
    signal
  );
}

export async function suggestDocumentOrder(
  documents: DocumentOrderInput[],
  signal?: AbortSignal
): Promise<OrderSuggestionResult> {
  return postAiJson<OrderSuggestionResult>(
    "/api/v1/ai/suggest-order",
    { documents },
    signal
  );
}
