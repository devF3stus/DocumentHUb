"use client";

import { useId, useState } from "react";
import { FromToBadges } from "@/components/shared/FromToBadges";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { Button } from "@/components/ui/Button";
import { FieldError, HelperText, Input, Label, Textarea } from "@/components/ui/FormFields";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { generateDocx } from "@/features/convert/api";
import { getOutputFilename } from "@/lib/files";
import type { Tool } from "@/lib/tools";
import { useUnsavedChangesGuard } from "@/lib/unsavedChanges";
import { useToolRun } from "@/lib/useToolRun";

export function GenerateDocxTool({ tool }: { tool: Tool }) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const { status, progress, result, error, run, reset } = useToolRun();
  useUnsavedChangesGuard(
    (title.trim().length > 0 || text.trim().length > 0) && !result
  );
  const titleId = useId();
  const titleHelpId = useId();
  const textId = useId();
  const textErrId = useId();

  const textMissing = touched && !text.trim();
  const canRun = text.trim().length > 0;

  const handleStartOver = () => {
    if ((title.trim() || text.trim()) && !confirmClear) {
      setConfirmClear(true);
      return;
    }
    setTitle("");
    setText("");
    setTouched(false);
    setConfirmClear(false);
    reset();
  };

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      options={
        <div className="space-y-4">
          <FromToBadges from="TEXT" to="DOCX" />

          <div className="space-y-1.5">
            <Label htmlFor={titleId}>Document title (optional)</Label>
            <Input
              id={titleId}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setConfirmClear(false);
                reset();
              }}
              describedById={titleHelpId}
              placeholder="e.g. Project Proposal"
            />
            <HelperText id={titleHelpId}>
              Inserted as Heading 1 at the top of your Word document.
            </HelperText>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={textId}>Document body</Label>
            <Textarea
              id={textId}
              rows={8}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setTouched(true);
                setConfirmClear(false);
                reset();
              }}
              onBlur={() => setTouched(true)}
              hasError={textMissing}
              describedById={textMissing ? textErrId : undefined}
              placeholder="Write or paste your document paragraphs here..."
            />
            {textMissing && (
              <FieldError id={textErrId}>
                Please enter document text before generating.
              </FieldError>
            )}
          </div>

          {confirmClear && (
            <StatusBanner
              variant="warning"
              title="Discard your draft?"
              message="Starting over will clear the title and body text you typed."
              extra={
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setTitle("");
                      setText("");
                      setTouched(false);
                      setConfirmClear(false);
                      reset();
                    }}
                  >
                    Yes, clear draft
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setConfirmClear(false)}
                  >
                    Keep editing
                  </Button>
                </div>
              }
            />
          )}
        </div>
      }
      primaryAction={{
        label: canRun ? "Generate Word document" : "Enter document text",
        disabled: !canRun,
        onClick: () => {
          setTouched(true);
          if (!canRun) return;
          void run(({ signal }) =>
            generateDocx(text, title || undefined, signal)
          );
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your Word document is ready"
            filename={
              title.trim()
                ? getOutputFilename(
                    [{ name: `${title.trim()}.docx` } as File],
                    tool,
                    result.filename,
                    "docx"
                  )
                : result.filename
            }
            blob={result.blob}
            onStartOver={handleStartOver}
          />
        ) : undefined
      }
    />
  );
}
