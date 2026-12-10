"use client";

import { useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { Button } from "@/components/ui/Button";
import { StatusBanner } from "@/components/ui/StatusBanner";
import type { FileAcceptSpec } from "@/lib/files";

interface UploadValidationResponse {
  valid: boolean;
  safe_filename: string;
  display_filename: string;
  extension: string;
  mime_type: string;
  size_bytes: number;
  user_mode: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const VALIDATOR_ACCEPT: FileAcceptSpec = {
  extensions: [".pdf", ".docx", ".png", ".jpg", ".jpeg", ".txt"],
  mimeTypes: [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/png",
    "image/jpeg",
    "text/plain",
  ],
};

export function UploadValidator() {
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] =
    useState<UploadValidationResponse | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleValidate = async () => {
    const selectedFile = files[0];
    if (!selectedFile) return;

    setUploading(true);
    setUploadResult(null);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch(`${API_URL}/api/v1/uploads/validate`, {
        method: "POST",
        body: formData,
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.detail ?? `Upload rejected (HTTP ${res.status})`);
      }

      setUploadResult(body as UploadValidationResponse);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Upload validation failed."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      <FileDropzone
        label="Select a file to test server-side validation"
        value={files}
        onChange={(next) => {
          setFiles(next);
          setUploadResult(null);
          setUploadError(null);
        }}
        accept={VALIDATOR_ACCEPT}
        disabled={uploading}
      />

      <Button
        variant="secondary"
        size="sm"
        disabled={files.length === 0}
        loading={uploading}
        onClick={handleValidate}
      >
        {uploading ? "Validating..." : "Validate Upload"}
      </Button>

      {uploadResult && (
        <StatusBanner
          variant="success"
          title={`Upload Validated (${uploadResult.user_mode})`}
          message={`${uploadResult.display_filename} -> ${uploadResult.safe_filename} (${uploadResult.mime_type}, ${uploadResult.size_bytes} bytes)`}
        />
      )}

      {uploadError && (
        <StatusBanner
          variant="danger"
          title="Rejected"
          message={uploadError}
        />
      )}
    </div>
  );
}
