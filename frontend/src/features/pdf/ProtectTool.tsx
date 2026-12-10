"use client";

import { Eye, EyeOff } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { Badge } from "@/components/ui/Badge";
import { Disclosure } from "@/components/ui/Disclosure";
import { FieldError, HelperText, Input, Label } from "@/components/ui/FormFields";
import { IconButton } from "@/components/ui/IconButton";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { protectPdf } from "@/features/pdf/api";
import { useLoadPendingFiles } from "@/features/pdf/usePendingPdfFiles";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { useToolRun } from "@/lib/useToolRun";

export function ProtectTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const { status, progress, result, error, run, reset } = useToolRun();
  const pwId = useId();
  const pwHelpId = useId();
  const confirmId = useId();
  const confirmErrId = useId();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  useLoadPendingFiles(tool, handlePending);

  useEffect(() => {
    return () => {
      setNewPassword("");
      setConfirmPassword("");
      setCurrentPassword("");
    };
  }, []);

  const file = files[0] ?? null;
  const tooShort = newPassword.length > 0 && newPassword.length < 4;
  const mismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;
  const canRun =
    Boolean(file) &&
    newPassword.length >= 4 &&
    newPassword === confirmPassword;

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <FileDropzone
          label="PDF to password-protect"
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
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text">Security</span>
              <Badge variant="pdf">AES-256 encryption</Badge>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={pwId}>Password</Label>
              <div className="flex items-center gap-2">
                <Input
                  id={pwId}
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    reset();
                  }}
                  hasError={tooShort}
                  describedById={pwHelpId}
                />
                <IconButton
                  aria-label={showNew ? "Hide password" : "Show password"}
                  variant="secondary"
                  onClick={() => setShowNew((v) => !v)}
                >
                  {showNew ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </IconButton>
              </div>
              <HelperText id={pwHelpId}>
                Use at least 8 characters (minimum 4 required).
              </HelperText>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={confirmId}>Confirm password</Label>
              <div className="flex items-center gap-2">
                <Input
                  id={confirmId}
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    reset();
                  }}
                  hasError={mismatch}
                  describedById={mismatch ? confirmErrId : undefined}
                />
                <IconButton
                  aria-label={
                    showConfirm ? "Hide confirm password" : "Show confirm password"
                  }
                  variant="secondary"
                  onClick={() => setShowConfirm((v) => !v)}
                >
                  {showConfirm ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </IconButton>
              </div>
              {mismatch && (
                <FieldError id={confirmErrId}>
                  Passwords do not match.
                </FieldError>
              )}
            </div>

            <StatusBanner
              variant="warning"
              message="If you forget this password, the PDF can't be opened. We don't keep a copy of it."
            />

            <Disclosure title="Already password-protected?">
              <div className="space-y-1.5">
                <Label htmlFor="protect-current-pw">Current password (optional)</Label>
                <Input
                  id="protect-current-pw"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
            </Disclosure>
          </div>
        ) : undefined
      }
      primaryAction={{
        label: !file
          ? "Select a PDF first"
          : !newPassword
          ? "Enter a password"
          : mismatch
          ? "Passwords must match"
          : "Protect PDF",
        disabled: !canRun,
        onClick: () => {
          if (!file) return;
          void run(({ signal }) =>
            protectPdf(
              file,
              newPassword,
              currentPassword || undefined,
              signal
            )
          );
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your protected PDF is ready"
            filename={getOutputFilename(files, tool, result.filename, "pdf")}
            blob={result.blob}
            onStartOver={() => {
              setFiles([]);
              setNewPassword("");
              setConfirmPassword("");
              setCurrentPassword("");
              reset();
            }}
          />
        ) : undefined
      }
    />
  );
}
