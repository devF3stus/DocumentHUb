"use client";

import Link from "next/link";
import { AiAssistantWorkspace } from "@/components/AiAssistantWorkspace";
import { ConversionWorkspace } from "@/components/ConversionWorkspace";
import { OcrWorkspace } from "@/components/OcrWorkspace";
import { PdfWorkspace } from "@/components/PdfWorkspace";
import { SmartWorkflowWorkspace } from "@/components/SmartWorkflowWorkspace";
import { UploadValidator } from "@/components/shared/UploadValidator";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { useBackendHealth } from "@/lib/hooks/useBackendHealth";
import { useSession } from "@/lib/hooks/useSession";

export default function ClassicPage() {
  const { status, details, error, apiUrl, recheck } = useBackendHealth();
  const session = useSession();

  return (
    <main className="min-h-screen bg-canvas text-text flex items-center justify-center p-6">
      <div className="max-w-xl w-full space-y-5 rounded-xl border border-border bg-surface p-8 shadow-card">
        <div className="flex items-center justify-between gap-2 rounded-sm border border-border bg-primary-soft px-3 py-2 text-xs text-text">
          <span>You&apos;re viewing the classic layout.</span>
          <Link
            href="/"
            className="font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm px-1"
          >
            Back to Home
          </Link>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Classic Single-Page Layout
            </p>
            <h1 className="text-3xl font-bold tracking-tight mt-1 text-text">
              DocumentHub
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-border bg-surface-2 px-3 py-1 text-xs text-muted">
              {session.authenticated
                ? session.displayName
                : session.supabaseConfigured
                ? "Auth Ready"
                : "Guest Mode"}
            </span>
            <ThemeToggle />
          </div>
        </div>

        <section className="rounded-card border border-border bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold tracking-tight text-text">
              Backend API Connection
            </h2>
            <button
              type="button"
              onClick={recheck}
              className="rounded-sm bg-primary hover:bg-primary-hover px-3 py-1.5 text-xs font-medium text-on-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              Re-check
            </button>
          </div>

          {status === "checking" && (
            <p className="text-sm text-muted">
              Checking {apiUrl}/health...
            </p>
          )}

          {status === "online" && details && (
            <div className="space-y-1 text-sm">
              <p className="text-success font-medium">
                Connected ({details.status.toUpperCase()})
              </p>
              <p className="text-muted">
                Service: <span className="text-text">{details.service}</span>{" "}
                &middot; v{details.version} ({details.environment})
              </p>
            </div>
          )}

          {status === "offline" && error && (
            <div className="space-y-1 text-sm">
              <p className="text-warning font-medium">Backend Offline</p>
              <p className="text-muted">{error}</p>
            </div>
          )}
        </section>

        <section className="rounded-card border border-border bg-surface p-5 space-y-3 shadow-card">
          <h2 className="text-sm font-bold tracking-tight text-text">
            Secure File Upload Validator
          </h2>
          <UploadValidator />
        </section>

        <PdfWorkspace />

        <ConversionWorkspace />

        <OcrWorkspace />

        <AiAssistantWorkspace />

        <SmartWorkflowWorkspace />
      </div>
    </main>
  );
}
