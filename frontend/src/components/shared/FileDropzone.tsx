"use client";

import { ArrowDown, ArrowUp, Camera, Trash2, UploadCloud } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { StatusBanner } from "@/components/ui/StatusBanner";
import {
  fileTypeLabel,
  formatBytes,
  matchesAccept,
  type FileAcceptSpec,
} from "@/lib/files";

export interface FileDropzoneProps {
  value: File[];
  onChange: (files: File[]) => void;
  accept: FileAcceptSpec;
  multiple?: boolean;
  minFiles?: number;
  maxFiles?: number;
  maxSizeBytes?: number;
  orderMatters?: boolean;
  allowCamera?: boolean;
  label?: string;
  helperText?: string;
  disabled?: boolean;
}

const DEFAULT_MAX_BYTES = 20 * 1024 * 1024;

function describeAccept(accept: FileAcceptSpec): string {
  if (accept.extensions.length === 0) return "Any supported files";
  const list = accept.extensions.map((e) => e.replace(".", "").toUpperCase());
  return `${list.join(", ")} files`;
}

export function FileDropzone({
  value,
  onChange,
  accept,
  multiple = false,
  minFiles,
  maxFiles,
  maxSizeBytes = DEFAULT_MAX_BYTES,
  orderMatters = false,
  allowCamera = false,
  label = "Upload files",
  helperText,
  disabled = false,
}: FileDropzoneProps) {
  const inputId = useId();
  const cameraInputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [rejections, setRejections] = useState<string[]>([]);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const coarse =
      typeof window !== "undefined" &&
      (window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0);
    const id = requestAnimationFrame(() => setIsTouchDevice(coarse));
    return () => cancelAnimationFrame(id);
  }, []);

  const acceptString = [
    ...accept.extensions,
    ...accept.mimeTypes,
  ].join(",");

  const processIncoming = (incoming: File[]) => {
    if (disabled || incoming.length === 0) return;
    const errors: string[] = [];
    const valid: File[] = [];

    for (const file of incoming) {
      if (!matchesAccept(file, accept)) {
        errors.push(`"${file.name}" is not an accepted file type.`);
        continue;
      }
      if (file.size === 0) {
        errors.push(`"${file.name}" is empty (0 B).`);
        continue;
      }
      if (file.size > maxSizeBytes) {
        errors.push(
          `"${file.name}" (${formatBytes(file.size)}) exceeds the ${formatBytes(
            maxSizeBytes
          )} limit.`
        );
        continue;
      }
      valid.push(file);
    }

    let nextFiles = multiple ? [...value, ...valid] : valid.slice(0, 1);

    if (!multiple && incoming.length > 1 && valid.length > 1) {
      errors.push("Only 1 file is allowed; kept the first valid file.");
    }

    if (multiple && typeof maxFiles === "number" && nextFiles.length > maxFiles) {
      errors.push(`Maximum of ${maxFiles} files allowed; extra files were skipped.`);
      nextFiles = nextFiles.slice(0, maxFiles);
    }

    setRejections(errors);
    if (valid.length > 0) {
      onChange(nextFiles);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    processIncoming(selected);
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const dropped = Array.from(e.dataTransfer.files);
    processIncoming(dropped);
  };

  const handleZoneKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      inputRef.current?.click();
    }
  };

  const removeAt = (index: number) => {
    onChange(value.filter((_, idx) => idx !== index));
  };

  const moveAt = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= value.length) return;
    const copy = [...value];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onChange(copy);
  };

  const needsMoreFiles =
    typeof minFiles === "number" && value.length > 0 && value.length < minFiles;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-semibold text-text">
          {label}
        </label>
        <span className="text-xs text-muted">
          {describeAccept(accept)}, up to {formatBytes(maxSizeBytes)}
        </span>
      </div>

      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={handleZoneKeyDown}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
          disabled ? "opacity-50 cursor-not-allowed" : ""
        } ${
          dragging
            ? "border-primary bg-primary-soft"
            : "border-border bg-surface hover:bg-surface-2"
        }`}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
          <UploadCloud aria-hidden="true" className="h-5 w-5" />
        </div>
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-text">
            Drop {multiple ? "files" : "a file"} here, or click to browse
          </p>
          <p className="text-xs text-muted">
            {helperText ??
              `${describeAccept(accept)} up to ${formatBytes(maxSizeBytes)}`}
          </p>
        </div>

        <input
          id={inputId}
          ref={inputRef}
          type="file"
          accept={acceptString || undefined}
          multiple={multiple}
          disabled={disabled}
          onChange={handleInputChange}
          className="sr-only"
        />
      </div>

      {allowCamera && isTouchDevice && (
        <div>
          <input
            id={cameraInputId}
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            disabled={disabled}
            onChange={handleInputChange}
            className="sr-only"
          />
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Camera className="h-4 w-4" />}
            onClick={() => cameraRef.current?.click()}
            disabled={disabled}
          >
            Use camera
          </Button>
        </div>
      )}

      {rejections.length > 0 && (
        <StatusBanner
          variant="danger"
          title="Some files were skipped"
          message={rejections.join(" ")}
          onDismiss={() => setRejections([])}
        />
      )}

      {value.length > 0 && (
        <ul className="space-y-2" aria-label="Selected files">
          {value.map((file, idx) => (
            <li
              key={`${file.name}-${file.size}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-sm border border-border bg-surface px-3 py-2 shadow-card"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {orderMatters && (
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                    {idx + 1}
                  </span>
                )}
                <Badge variant="neutral">
                  {fileTypeLabel(file.name, file.type)}
                </Badge>
                <div className="min-w-0">
                  <p
                    title={file.name}
                    className="truncate text-xs font-semibold text-text"
                  >
                    {file.name}
                  </p>
                  <p className="text-xs text-muted">{formatBytes(file.size)}</p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {orderMatters && (
                  <>
                    <IconButton
                      aria-label={`Move ${file.name} up`}
                      size="sm"
                      disabled={disabled || idx === 0}
                      onClick={() => moveAt(idx, -1)}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </IconButton>
                    <IconButton
                      aria-label={`Move ${file.name} down`}
                      size="sm"
                      disabled={disabled || idx === value.length - 1}
                      onClick={() => moveAt(idx, 1)}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </IconButton>
                  </>
                )}
                <IconButton
                  aria-label={`Remove ${file.name}`}
                  size="sm"
                  disabled={disabled}
                  onClick={() => removeAt(idx)}
                >
                  <Trash2 className="h-4 w-4 text-danger" />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      {(needsMoreFiles || (typeof minFiles === "number" && value.length === 0)) && (
        <p className="text-xs text-muted">
          Add at least {minFiles} {minFiles === 1 ? "file" : "files"} to continue.
        </p>
      )}
    </div>
  );
}
