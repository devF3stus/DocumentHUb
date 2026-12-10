"use client";

import { Eye, EyeOff } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { FieldError, Input, Label } from "@/components/ui/FormFields";
import { IconButton } from "@/components/ui/IconButton";
import { unlockPdf } from "@/features/pdf/api";
import { useLoadPendingFiles } from "@/features/pdf/usePendingPdfFiles";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { useToolRun } from "@/lib/useToolRun";

export function UnlockTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  const { status, progress, result, error, run, reset } = useToolRun();
  const pwId = useId();
  const errId = useId();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  useLoadPendingFiles(tool, handlePending);

  useEffect(() => {
    return () => {
      setPassword("");
    };
  }, []);

  const file = files[0] ?? null;
  const canRun = Boolean(file) && password.length > 0;

  return (
    <ToolPage
      tool={tool}
      status={status === "error" ? "idle" : status}
      progress={progress}
      error={null}
      dropzone={
        <FileDropzone
          label="Locked PDF to unlock"
          value={files}
          onChange={(next) => {
            setFiles(next);
            reset();
          }}
          accept={tool.accepts}
        />
      }
      options={
        file ? (
          <div className="space-y-1.5">
            <Label htmlFor={pwId}>PDF password</Label>
            <div className="flex items-center gap-2">
              <Input
                id={pwId}
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (status === "error") reset();
                }}
                hasError={status === "error" && Boolean(error)}
                describedById={status === "error" && error ? errId : undefined}
                placeholder="Enter the PDF password"
              />
              <IconButton
                aria-label={showPw ? "Hide password" : "Show password"}
                variant="secondary"
                onClick={() => setShowPw((v) => !v)}
              >
                {showPw ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </IconButton>
            </div>
            {status === "error" && error && (
              <FieldError id={errId}>{error}</FieldError>
            )}
          </div>
        ) : undefined
      }
      primaryAction={{
        label: !file
          ? "Select a PDF first"
          : !password
          ? "Enter the password"
          : "Unlock PDF",
        disabled: !canRun,
        onClick: () => {
          if (!file) return;
          void run(({ signal }) => unlockPdf(file, password, signal));
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your unlocked PDF is ready"
            filename={getOutputFilename(files, tool, result.filename, "pdf")}
            blob={result.blob}
            onStartOver={() => {
              setFiles([]);
              setPassword("");
              reset();
            }}
          />
        ) : undefined
      }
    />
  );
}
