import { ApiError, type BlobToolResult } from "@/lib/useToolRun";

export const WORKFLOW_JOB_STORAGE_KEY = "dochub-workflow-job";
export const WORKFLOW_TTL_MS = 15 * 60 * 1000;

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export interface WorkflowDocItem {
  id: string;
  original_filename: string;
  category: string;
  suggested_filename: string;
  suggested_position: number;
}

export interface AnalyzeResponse {
  workflow_id: string;
  ai_used: boolean;
  ai_note: string;
  documents: WorkflowDocItem[];
}

export interface BuildWorkflowResponse {
  job_id: string;
  status: string;
}

export interface WorkflowJobStatus {
  job_id: string;
  status: "pending" | "processing" | "completed" | "failed" | string;
  progress: number;
  output_filename: string;
  error: string | null;
}

function parseFilename(
  contentDisposition: string | null,
  fallback: string
): string {
  if (!contentDisposition) return fallback;
  const match = /filename="?([^";]+)"?/i.exec(contentDisposition);
  return match?.[1]?.trim() || fallback;
}

export async function analyzeWorkflowDocuments(
  files: File[],
  useAi = true,
  signal?: AbortSignal
): Promise<AnalyzeResponse> {
  const formData = new FormData();
  files.forEach((f) => formData.append("files", f));
  formData.append("use_ai", String(useAi));

  const res = await fetch(`${API_URL}/api/v1/workflows/analyze`, {
    method: "POST",
    body: formData,
    signal,
  });

  const body = (await res.json().catch(() => ({}))) as Partial<AnalyzeResponse> & {
    detail?: string;
  };
  if (!res.ok) {
    throw new ApiError(
      res.status,
      body.detail ?? `Analysis failed (HTTP ${res.status})`
    );
  }
  return body as AnalyzeResponse;
}

export async function startWorkflowBuild(
  workflowId: string,
  orderedIds: string[],
  outputFilename: string,
  signal?: AbortSignal
): Promise<BuildWorkflowResponse> {
  const res = await fetch(`${API_URL}/api/v1/workflows/build`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      workflow_id: workflowId,
      ordered_ids: orderedIds,
      output_filename: outputFilename,
    }),
    signal,
  });

  const body = (await res.json().catch(() => ({}))) as Partial<BuildWorkflowResponse> & {
    detail?: string;
  };
  if (!res.ok) {
    throw new ApiError(
      res.status,
      body.detail ?? "Could not start workflow job."
    );
  }
  return body as BuildWorkflowResponse;
}

export async function getWorkflowJobStatus(
  jobId: string,
  signal?: AbortSignal
): Promise<WorkflowJobStatus> {
  const res = await fetch(`${API_URL}/api/v1/workflows/jobs/${jobId}`, {
    signal,
  });
  const body = (await res.json().catch(() => ({}))) as Partial<WorkflowJobStatus> & {
    detail?: string;
  };
  if (!res.ok) {
    throw new ApiError(
      res.status,
      res.status === 404
        ? "This job is no longer available. It may have expired. Please build again."
        : body.detail ?? `Could not check job status (HTTP ${res.status})`
    );
  }
  return body as WorkflowJobStatus;
}

export async function downloadWorkflowResult(
  jobId: string,
  fallbackFilename = "combined-documents.pdf",
  signal?: AbortSignal
): Promise<BlobToolResult> {
  const res = await fetch(
    `${API_URL}/api/v1/workflows/jobs/${jobId}/download`,
    { signal }
  );
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new ApiError(
      res.status,
      res.status === 404
        ? "This job is no longer available. It may have expired. Please build again."
        : body.detail ?? "Failed to download completed PDF."
    );
  }
  const blob = await res.blob();
  const filename = parseFilename(
    res.headers.get("content-disposition"),
    fallbackFilename
  );
  return { blob, filename };
}
