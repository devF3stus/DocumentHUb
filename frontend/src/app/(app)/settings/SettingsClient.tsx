"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { UploadValidator } from "@/components/shared/UploadValidator";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Toggle } from "@/components/ui/Toggle";
import { useRecent } from "@/features/recent/RecentProvider";
import { useAiStatus } from "@/lib/hooks/useAiStatus";
import { useBackendHealth } from "@/lib/hooks/useBackendHealth";
import { useSession } from "@/lib/hooks/useSession";

const THEME_OPTIONS = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
] as const;

export function SettingsClient() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [confirmClearRecent, setConfirmClearRecent] = useState(false);
  const recent = useRecent();
  const session = useSession();
  const aiStatus = useAiStatus();
  const { status, details, error, apiUrl, recheck } = useBackendHealth();

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div className="mx-auto max-w-[760px] space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-text">Settings</h1>

      {/* Appearance */}
      <section className="rounded-card border border-border bg-surface p-5 space-y-3 shadow-card">
        <h2 className="text-base font-bold tracking-tight text-text">
          Appearance
        </h2>
        <p className="text-xs text-muted">
          Choose Light, Dark, or follow your device&apos;s system setting.
        </p>
        <div className="flex flex-wrap gap-2">
          {THEME_OPTIONS.map((opt) => (
            <Chip
              key={opt.id}
              selected={mounted && theme === opt.id}
              onClick={() => setTheme(opt.id)}
            >
              {opt.label}
            </Chip>
          ))}
        </div>
      </section>

      {/* Recent documents */}
      <section
        id="recent-documents"
        className="rounded-card border border-border bg-surface p-5 space-y-4 shadow-card"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold tracking-tight text-text">
            Recent documents
          </h2>
          <Badge variant="neutral">
            {recent.recents.length}{" "}
            {recent.recents.length === 1 ? "item" : "items"}
          </Badge>
        </div>

        <div className="space-y-1.5">
          <Toggle
            checked={recent.enabled}
            onChange={(next) => recent.setEnabled(next)}
            label="Remember my recent documents list on this device"
          />
          <p className="text-xs text-muted">
            Only file names, types, and sizes are remembered. The files
            themselves are never saved on your device.
          </p>
        </div>

        {!confirmClearRecent ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={recent.recents.length === 0}
            onClick={() => setConfirmClearRecent(true)}
          >
            Clear recent documents
          </Button>
        ) : (
          <StatusBanner
            variant="warning"
            title="Clear your recent documents list?"
            message="This removes all recent items and in-memory files from this device."
            extra={
              <div className="flex gap-2 pt-1">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    recent.clear();
                    setConfirmClearRecent(false);
                  }}
                >
                  Clear all
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setConfirmClearRecent(false)}
                >
                  Cancel
                </Button>
              </div>
            }
          />
        )}
      </section>

      {/* Account */}
      <section className="rounded-card border border-border bg-surface p-5 space-y-2 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold tracking-tight text-text">
            Account
          </h2>
          <Badge variant={session.authenticated ? "success" : "neutral"}>
            {session.authenticated ? "Signed in" : "Guest mode"}
          </Badge>
        </div>
        <p className="text-xs text-muted">
          {session.authenticated
            ? `Signed in as ${session.email ?? session.displayName}.`
            : "You are using DocumentHub as a guest. Basic document tools work without an account."}
        </p>
      </section>

      {/* AI */}
      <section className="rounded-card border border-border bg-surface p-5 space-y-3 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold tracking-tight text-text">
            AI Assistant
          </h2>
          <Badge variant={aiStatus.available ? "ai" : "warning"}>
            {aiStatus.loading
              ? "Checking..."
              : aiStatus.available
              ? `${aiStatus.provider} ready`
              : "Unavailable"}
          </Badge>
        </div>
        <StatusBanner
          variant={aiStatus.available ? "info" : "warning"}
          message={
            aiStatus.available
              ? aiStatus.privacyDisclosure
              : `${aiStatus.reason ?? "AI unavailable."} ${aiStatus.privacyDisclosure}`
          }
        />
      </section>

      {/* Diagnostics */}
      <section className="rounded-card border border-border bg-surface p-5 space-y-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold tracking-tight text-text">
            Diagnostics
          </h2>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              void recheck();
            }}
          >
            Check again
          </Button>
        </div>

        {status === "online" && details ? (
          <StatusBanner
            variant="success"
            title="Backend Online"
            message={`${details.service} v${details.version} (${details.environment}) at ${apiUrl}`}
          />
        ) : status === "offline" ? (
          <StatusBanner
            variant="danger"
            title="Backend Offline"
            message={error ?? `Could not reach ${apiUrl}/health`}
          />
        ) : (
          <p className="text-xs text-muted">Checking {apiUrl}/health...</p>
        )}

        <div className="border-t border-border pt-4 space-y-2">
          <h3 className="text-sm font-bold tracking-tight text-text">
            Secure File Upload Validator
          </h3>
          <UploadValidator />
        </div>
      </section>

      {/* About */}
      <section className="rounded-card border border-border bg-surface p-5 space-y-2 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold tracking-tight text-text">
            About DocumentHub
          </h2>
          <Badge variant="success">Open source</Badge>
        </div>
        <p className="text-xs text-muted">
          Frontend v0.1.0 &middot; Free, privacy-first intelligent document
          processing.
        </p>
      </section>
    </div>
  );
}
