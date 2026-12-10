"use client";

import { FileText, FolderOpen, Search, Settings, Sparkles, Trash2 } from "lucide-react";
import { useMemo, useState, type ChangeEvent } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { HubTile } from "@/components/shared/HubTile";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { ToolCard } from "@/components/shared/ToolCard";
import { ToolPage, type ToolStatus } from "@/components/shared/ToolPage";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Disclosure } from "@/components/ui/Disclosure";
import { EmptyState, Skeleton, Spinner } from "@/components/ui/Feedback";
import { FieldError, HelperText, Input, Label, Select, Textarea } from "@/components/ui/FormFields";
import { IconButton } from "@/components/ui/IconButton";
import { Menu } from "@/components/ui/Menu";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Tabs } from "@/components/ui/Tabs";
import { Toggle } from "@/components/ui/Toggle";
import {
  HUBS,
  TOOLS,
  getTool,
  getToolsByHub,
  getToolsForFile,
  searchTools,
} from "@/lib/tools";
import { verifyCoverage } from "@/lib/tools.coverage";

export function DevPreviewClient() {
  const [chipAngle, setChipAngle] = useState("90");
  const [toggleOn, setToggleOn] = useState(true);
  const [activeTab, setActiveTab] = useState("tab-a");
  const [menuNote, setMenuNote] = useState("No menu action triggered yet.");
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);
  const [scanFiles, setScanFiles] = useState<File[]>([]);
  const [compressFiles, setCompressFiles] = useState<File[]>([]);
  const [toolStatus, setToolStatus] = useState<ToolStatus>("idle");
  const [searchQuery, setSearchQuery] = useState("");
  const [probeFile, setProbeFile] = useState<{ name: string; type: string }>({
    name: "sample.pdf",
    type: "application/pdf",
  });

  const missingEndpoints = useMemo(() => verifyCoverage(), []);
  const compressTool = getTool("pdf-compress")!;
  const mergeTool = getTool("pdf-merge")!;
  const scanTool = getTool("ocr-scan")!;

  const sampleBlob = useMemo(
    () => new Blob(["DocumentHub Phase 2 preview download."], { type: "text/plain" }),
    []
  );

  const searchResults = useMemo(() => searchTools(searchQuery), [searchQuery]);
  const matchedGroups = useMemo(() => getToolsForFile(probeFile), [probeFile]);

  const handleProbeChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setProbeFile({ name: f.name, type: f.type });
  };

  return (
    <main className="min-h-screen bg-canvas text-text px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[1100px] space-y-10">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-6 shadow-card">
          <div>
            <Badge variant="ai">Dev Only</Badge>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-text">
              DocumentHub Component &amp; Registry Preview
            </h1>
            <p className="text-sm text-muted">
              Phase 2 UI primitives, feature components, registry, and coverage check.
            </p>
          </div>
          <ThemeToggle />
        </header>

        {/* Coverage Banner */}
        <section className="space-y-3">
          <SectionHeader title="Endpoint Coverage Check" />
          {missingEndpoints.length === 0 ? (
            <StatusBanner
              variant="success"
              title="All documented endpoints covered"
              message={`Verified all ${TOOLS.length} tools and non-tool endpoints from REDESIGN.md Section 2.`}
            />
          ) : (
            <StatusBanner
              variant="danger"
              title="Missing documented endpoints"
              message={missingEndpoints.join(", ")}
            />
          )}
        </section>

        {/* HubTiles */}
        <section className="space-y-3">
          <SectionHeader title="HubTiles (5 Hubs + Unavailable State)" count={6} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {HUBS.map((hub) => (
              <HubTile key={hub.id} hub={hub} />
            ))}
            <HubTile
              hub={HUBS[3]}
              disabled
              unavailableReason="OPENROUTER_API_KEY is not configured."
            />
          </div>
        </section>

        {/* ToolCards */}
        <section className="space-y-3">
          <SectionHeader title="ToolCards (One per Hub + Compact)" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {HUBS.map((hub) => {
              const firstTool = getToolsByHub(hub.id)[0];
              return firstTool ? <ToolCard key={firstTool.id} tool={firstTool} /> : null;
            })}
            <ToolCard tool={compressTool} compact />
          </div>
        </section>

        {/* Primitives */}
        <section className="space-y-5 rounded-card border border-border bg-surface p-6 shadow-card">
          <SectionHeader title="UI Primitives" />

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="primary" loading>
              Loading
            </Button>
            <Button variant="primary" disabled>
              Disabled
            </Button>
            <Button variant="secondary" href="/">
              Link Button
            </Button>
            <IconButton aria-label="Settings" variant="secondary">
              <Settings className="h-4 w-4" />
            </IconButton>
            <Menu
              triggerLabel="Document options"
              items={[
                {
                  id: "open",
                  label: "Open in PDF Tools",
                  icon: <FileText className="h-4 w-4" />,
                  onSelect: () => setMenuNote("Selected: Open in PDF Tools"),
                },
                {
                  id: "ai",
                  label: "Summarize with AI",
                  icon: <Sparkles className="h-4 w-4" />,
                  onSelect: () => setMenuNote("Selected: Summarize with AI"),
                },
                {
                  id: "delete",
                  label: "Remove from list",
                  icon: <Trash2 className="h-4 w-4" />,
                  danger: true,
                  onSelect: () => setMenuNote("Selected: Remove from list"),
                },
              ]}
            />
            <span className="text-xs text-muted">{menuNote}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {["90", "180", "270"].map((deg) => (
              <Chip
                key={deg}
                selected={chipAngle === deg}
                onClick={() => setChipAngle(deg)}
              >
                {deg}°
              </Chip>
            ))}
            <Badge variant="neutral">PDF</Badge>
            <Badge variant="success">95% Confidence</Badge>
            <Badge variant="warning">Low Confidence</Badge>
            <Badge variant="danger">Rejected</Badge>
            <Badge variant="pdf">PDF Hub</Badge>
            <Badge variant="convert">Convert</Badge>
            <Badge variant="ocr">OCR</Badge>
            <Badge variant="ai">AI</Badge>
            <Badge variant="workflows">Workflows</Badge>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="demo-input">Page Ranges</Label>
              <Input
                id="demo-input"
                defaultValue="1-3, 5"
                describedById="demo-helper"
              />
              <HelperText id="demo-helper">
                Use commas and hyphens, e.g. 1-3, 5.
              </HelperText>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="demo-error-input">Password (Error State)</Label>
              <Input
                id="demo-error-input"
                defaultValue="abc"
                hasError
                describedById="demo-error-msg"
              />
              <FieldError id="demo-error-msg">
                Password must be at least 4 characters.
              </FieldError>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="demo-select">OCR Language</Label>
              <Select id="demo-select" defaultValue="eng">
                <option value="eng">English (eng)</option>
                <option value="fra">French (fra)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="demo-textarea">Notes</Label>
              <Textarea id="demo-textarea" rows={2} placeholder="Type here..." />
            </div>
          </div>

          <Toggle
            id="demo-toggle"
            checked={toggleOn}
            onChange={setToggleOn}
            label="Preprocess scanned images"
            description="Deskew and denoise before running Tesseract OCR."
          />

          <Tabs
            activeId={activeTab}
            onChange={setActiveTab}
            ariaLabel="Preview tabs"
            items={[
              {
                id: "tab-a",
                label: "Original",
                content: <p className="text-xs text-muted">Original scan preview panel.</p>,
              },
              {
                id: "tab-b",
                label: "Extracted Text",
                content: <p className="text-xs text-muted">Editable OCR text panel.</p>,
              },
            ]}
          />

          <Disclosure title="Advanced options">
            <p className="text-xs text-muted">
              DPI, compression level, or custom output filename options live here.
            </p>
          </Disclosure>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <StatusBanner variant="info" title="Info" message="AI outputs are suggestions only." />
            <StatusBanner variant="success" title="Success" message="Your PDF is ready." />
            <StatusBanner variant="warning" title="Caution" message="Low OCR confidence (62%)." />
            <StatusBanner variant="danger" title="Error" message="Executable files are not permitted." />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ProgressBar value={65} label="Merging documents..." />
            <ProgressBar label="Waiting for OpenRouter..." />
          </div>

          <div className="flex items-center gap-4">
            <Spinner />
            <Skeleton className="h-6 w-48" />
          </div>

          <EmptyState
            icon={<FolderOpen className="h-6 w-6" />}
            title="No recent documents yet"
            message="Scan a document or import a file to get started."
            actions={[
              { label: "Scan Document", href: "/ocr/scan", variant: "primary" },
              { label: "Browse Tools", href: "/tools", variant: "secondary" },
            ]}
          />
        </section>

        {/* FileDropzone demos */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-card border border-border bg-surface p-5 shadow-card">
            <FileDropzone
              label="Merge PDFs Dropzone (orderMatters, minFiles: 2)"
              value={mergeFiles}
              onChange={setMergeFiles}
              accept={mergeTool.accepts}
              multiple={mergeTool.multiple}
              minFiles={mergeTool.minFiles}
              orderMatters={mergeTool.orderMatters}
            />
          </div>
          <div className="rounded-card border border-border bg-surface p-5 shadow-card">
            <FileDropzone
              label="Scan & OCR Dropzone (allowCamera)"
              value={scanFiles}
              onChange={setScanFiles}
              accept={scanTool.accepts}
              multiple={false}
              allowCamera
            />
          </div>
        </section>

        {/* ToolPage & ResultPanel demo */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionHeader title="ToolPage & ResultPanel Preview" />
            <div className="flex flex-wrap gap-1.5">
              {(["idle", "processing", "success", "error"] as ToolStatus[]).map((st) => (
                <Chip
                  key={st}
                  selected={toolStatus === st}
                  onClick={() => setToolStatus(st)}
                >
                  {st}
                </Chip>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-canvas p-4 sm:p-6">
            <ToolPage
              tool={compressTool}
              status={toolStatus}
              progress={toolStatus === "processing" ? 68 : undefined}
              error={
                toolStatus === "error"
                  ? "Invalid or corrupted PDF file."
                  : null
              }
              dropzone={
                <FileDropzone
                  value={compressFiles}
                  onChange={setCompressFiles}
                  accept={compressTool.accepts}
                />
              }
              options={
                <Disclosure title="Advanced options">
                  <p className="text-xs text-muted">Standard lossless stream compression.</p>
                </Disclosure>
              }
              primaryAction={{
                label: "Compress PDF",
                onClick: () => setToolStatus("success"),
              }}
              result={
                toolStatus === "success" ? (
                  <ResultPanel
                    title="Your PDF is ready"
                    filename="sample_compressed.txt"
                    blob={sampleBlob}
                    textPreview="Preview: generated sample Blob so you can test the Download button."
                    onSaveToRecent={() => setMenuNote("Saved to Recent (demo)")}
                    onContinue={() => setMenuNote("Continue with file (demo)")}
                    onStartOver={() => setToolStatus("idle")}
                  />
                ) : undefined
              }
            />
          </div>
        </section>

        {/* Search & File-matching demos */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-card border border-border bg-surface p-5 space-y-3 shadow-card">
            <SectionHeader title="searchTools() Demo" count={searchResults.length} />
            <div className="flex items-center gap-2">
              <Search aria-hidden="true" className="h-4 w-4 text-muted shrink-0" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder='Try "smaller", "password", or "combine"...'
              />
            </div>
            <div className="space-y-2">
              {searchResults.map((tool) => (
                <ToolCard key={tool.id} tool={tool} compact />
              ))}
            </div>
          </div>

          <div className="rounded-card border border-border bg-surface p-5 space-y-3 shadow-card">
            <SectionHeader title="getToolsForFile() Demo" />
            <div className="flex flex-wrap gap-2">
              {[
                { name: "contract.pdf", type: "application/pdf" },
                { name: "essay.docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
                { name: "receipt.png", type: "image/png" },
                { name: "notes.txt", type: "text/plain" },
              ].map((sample) => (
                <Chip
                  key={sample.name}
                  selected={probeFile.name === sample.name}
                  onClick={() => setProbeFile(sample)}
                >
                  {sample.name}
                </Chip>
              ))}
            </div>
            <input
              type="file"
              onChange={handleProbeChange}
              className="block w-full text-xs text-text file:mr-3 file:rounded-sm file:border file:border-border file:bg-surface-2 file:px-3 file:py-2 file:text-xs file:font-medium file:text-text"
            />
            <p className="text-xs text-muted">
              Matching tools for <strong className="text-text">{probeFile.name}</strong>:
            </p>
            <div className="space-y-3">
              {matchedGroups.map((group) => (
                <div key={group.hub.id} className="space-y-1.5">
                  <p className="text-xs font-bold text-text">{group.hub.name}</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {group.tools.map((t) => (
                      <ToolCard key={t.id} tool={t} compact />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Full Registry Table */}
        <section className="rounded-card border border-border bg-surface p-5 space-y-3 shadow-card">
          <SectionHeader title="Tool Registry" count={TOOLS.length} />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted">
                  <th className="py-2 pr-3 font-semibold">Tool</th>
                  <th className="py-2 pr-3 font-semibold">Hub</th>
                  <th className="py-2 pr-3 font-semibold">Route</th>
                  <th className="py-2 pr-3 font-semibold">Accepts</th>
                  <th className="py-2 font-semibold">Endpoints</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {TOOLS.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2 pr-3 font-semibold text-text whitespace-nowrap">
                      {t.name}
                    </td>
                    <td className="py-2 pr-3">
                      <Badge variant={t.hub}>{t.hub}</Badge>
                    </td>
                    <td className="py-2 pr-3 text-muted whitespace-nowrap">{t.route}</td>
                    <td className="py-2 pr-3 text-muted">
                      {t.accepts.extensions.join(", ") || "Text form"}
                    </td>
                    <td className="py-2 text-muted">{t.endpoints.join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
