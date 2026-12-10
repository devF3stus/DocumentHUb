"use client";

import { FileText, FolderOpen, Home, Settings, Wrench } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { HUB_TINT_CLASSES, ToolIcon } from "@/components/shared/ToolIcon";
import { ScanButton } from "@/components/shell/ScanButton";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { useBackendHealth } from "@/lib/hooks/useBackendHealth";
import { useSession } from "@/lib/hooks/useSession";
import { HUBS } from "@/lib/tools";

const NAV_ITEMS = [
  { id: "home", label: "Home", href: "/", icon: Home },
  { id: "folders", label: "Folders", href: "/folders", icon: FolderOpen },
  { id: "tools", label: "Tools", href: "/tools", icon: Wrench },
  { id: "settings", label: "Settings", href: "/settings", icon: Settings },
] as const;

function isHubOrToolPath(pathname: string): boolean {
  return HUBS.some(
    (h) => pathname === h.route || pathname.startsWith(`${h.route}/`)
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { status, recheck } = useBackendHealth();
  const session = useSession();
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const isNavActive = (href: string, forBottomNav: boolean) => {
    if (href === "/") return pathname === "/";
    if (href === "/tools" && forBottomNav) {
      return pathname === "/tools" || isHubOrToolPath(pathname);
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const healthLabel =
    status === "online"
      ? "Backend API is online"
      : status === "offline"
      ? "Backend API is offline"
      : "Checking backend API status";

  const healthDotClass =
    status === "online"
      ? "bg-success"
      : status === "offline"
      ? "bg-danger"
      : "bg-muted";

  return (
    <div className="min-h-screen bg-canvas text-text flex flex-col lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-sm focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-primary focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>

      {/* Desktop Left Sidebar (>= 1024px) */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto"
      >
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary">
            <FileText aria-hidden="true" className="h-5 w-5" />
          </div>
          <span className="text-base font-bold tracking-tight text-text">
            DocumentHub
          </span>
        </div>

        <nav className="flex-1 space-y-6 p-3">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item.href, false);
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-sm px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "bg-primary-soft text-primary"
                        : "text-muted hover:bg-surface-2 hover:text-text"
                    }`}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="space-y-1.5">
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-muted">
              Hubs
            </p>
            <ul className="space-y-1">
              {HUBS.map((hub) => {
                const active =
                  pathname === hub.route || pathname.startsWith(`${hub.route}/`);
                const tint = HUB_TINT_CLASSES[hub.tint];
                return (
                  <li key={hub.id}>
                    <Link
                      href={hub.route}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-11 items-center gap-3 rounded-sm px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        active
                          ? "bg-primary-soft text-primary font-semibold"
                          : "text-text hover:bg-surface-2"
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-sm ${tint.soft} ${tint.text}`}
                      >
                        <ToolIcon name={hub.icon} className="h-4 w-4" />
                      </span>
                      <span className="truncate">{hub.name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-border bg-surface">
          <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                href="/"
                className="flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <FileText aria-hidden="true" className="h-5 w-5" />
              </Link>
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-tight text-text lg:hidden truncate">
                  DocumentHub
                </p>
                <p className="hidden min-[400px]:block text-xs text-muted truncate">
                  Your documents, in focus.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span
                role="status"
                aria-label={healthLabel}
                title={healthLabel}
                className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 text-xs text-muted"
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${healthDotClass}`}
                />
                <span className="hidden sm:inline">
                  {status === "online"
                    ? "Online"
                    : status === "offline"
                    ? "Offline"
                    : "Checking"}
                </span>
              </span>

              <span className="inline-flex h-7 items-center rounded-full border border-border bg-surface-2 px-2.5 text-xs font-medium text-text">
                {session.displayName}
              </span>

              <ThemeToggle />
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-6 pb-28 sm:px-6 lg:pb-12 space-y-5"
        >
          {status === "offline" && !bannerDismissed && (
            <StatusBanner
              variant="warning"
              message="Can't reach the server right now. Tools may not work until it's back."
              actionLabel="Retry"
              onAction={() => {
                void recheck();
              }}
              onDismiss={() => setBannerDismissed(true)}
            />
          )}

          {children}
        </main>
      </div>

      {/* Mobile & Tablet Fixed Bottom Nav (< 1024px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href, true);
            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                    active ? "text-primary font-semibold" : "text-muted"
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 h-0.5 w-8 rounded-full bg-primary"
                    />
                  )}
                  <Icon aria-hidden="true" className="h-5 w-5" />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <ScanButton />
    </div>
  );
}
