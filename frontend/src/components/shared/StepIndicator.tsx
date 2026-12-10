"use client";

import { Check } from "lucide-react";

export interface StepItem {
  id: string;
  label: string;
}

export interface StepIndicatorProps {
  steps: StepItem[];
  currentStep: number; // 1-based
  onStepSelect?: (stepNumber: number) => void;
}

export function StepIndicator({
  steps,
  currentStep,
  onStepSelect,
}: StepIndicatorProps) {
  return (
    <nav aria-label="Progress steps">
      <ol className="flex flex-wrap items-center gap-2 sm:gap-4">
        {steps.map((step, idx) => {
          const stepNum = idx + 1;
          const isCurrent = stepNum === currentStep;
          const isDone = stepNum < currentStep;
          const clickable = Boolean(onStepSelect && isDone);

          const badgeClasses = isCurrent
            ? "bg-primary text-on-primary border-transparent"
            : isDone
            ? "bg-success-soft text-success border-border"
            : "bg-surface-2 text-muted border-border";

          const content = (
            <span className="inline-flex items-center gap-2">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${badgeClasses}`}
              >
                {isDone ? (
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                ) : (
                  stepNum
                )}
              </span>
              <span
                className={`text-xs font-semibold ${
                  isCurrent ? "text-text" : isDone ? "text-text" : "text-muted"
                }`}
              >
                {step.label}
              </span>
            </span>
          );

          return (
            <li
              key={step.id}
              aria-current={isCurrent ? "step" : undefined}
              className="flex items-center gap-2"
            >
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onStepSelect?.(stepNum)}
                  className="min-h-11 sm:min-h-9 rounded-sm px-1.5 py-1 transition-colors hover:bg-surface-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                >
                  {content}
                </button>
              ) : (
                <div className="px-1.5 py-1">{content}</div>
              )}
              {idx < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className="hidden sm:inline-block h-px w-6 bg-border"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
