"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/Button";

function RouteResetWatcher({ onReset }: { onReset: () => void }) {
  const pathname = usePathname();
  useEffect(() => {
    const id = requestAnimationFrame(onReset);
    return () => cancelAnimationFrame(id);
  }, [onReset, pathname]);
  return null;
}

interface UnsavedChangesContextValue {
  dirty: boolean;
  setDirty: (next: boolean) => void;
}

const UnsavedChangesContext = createContext<UnsavedChangesContextValue>({
  dirty: false,
  setDirty: () => {},
});

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [dirty, setDirty] = useState(false);
  const [promptState, setPromptState] = useState<{
    open: boolean;
    targetHref: string | null;
    isPopState: boolean;
  }>({ open: false, targetHref: null, isPopState: false });

  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const dirtyRef = useRef(dirty);
  const guardPushedRef = useRef(false);
  const bypassPopRef = useRef(false);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  const handleRouteReset = useCallback(() => {
    setDirty(false);
    setPromptState({ open: false, targetHref: null, isPopState: false });
    guardPushedRef.current = false;
  }, []);

  // Browser tab close / reload warning
  useEffect(() => {
    if (!dirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  // Push a history guard entry when dirty so Back button can be intercepted
  useEffect(() => {
    if (dirty && !guardPushedRef.current) {
      window.history.pushState({ __dochubGuard: true }, "");
      guardPushedRef.current = true;
    }
  }, [dirty]);

  // Intercept browser Back button (popstate)
  useEffect(() => {
    const handlePopState = () => {
      if (bypassPopRef.current) {
        bypassPopRef.current = false;
        return;
      }
      if (!dirtyRef.current) return;

      // Re-push guard so we stay on the current page while confirming
      window.history.pushState({ __dochubGuard: true }, "");
      guardPushedRef.current = true;
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setPromptState({ open: true, targetHref: null, isPopState: true });
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Intercept in-app <a> clicks while dirty
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (!dirtyRef.current) return;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      if (anchor.hasAttribute("download") || anchor.target === "_blank") return;

      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/")) return;
      if (href === window.location.pathname) return;

      e.preventDefault();
      e.stopPropagation();
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setPromptState({ open: true, targetHref: href, isPopState: false });
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  const handleStay = useCallback(() => {
    setPromptState({ open: false, targetHref: null, isPopState: false });
    previousFocusRef.current?.focus();
  }, []);

  const handleLeave = useCallback(() => {
    const { targetHref, isPopState } = promptState;
    setDirty(false);
    dirtyRef.current = false;
    setPromptState({ open: false, targetHref: null, isPopState: false });

    if (isPopState) {
      bypassPopRef.current = true;
      guardPushedRef.current = false;
      window.history.go(-2);
    } else if (targetHref) {
      guardPushedRef.current = false;
      router.push(targetHref);
    }
  }, [promptState, router]);

  useEffect(() => {
    if (!promptState.open) return;
    const id = requestAnimationFrame(() =>
      dialogRef.current?.querySelector<HTMLButtonElement>("button")?.focus()
    );
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleStay();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("keydown", handleKey);
    };
  }, [handleStay, promptState.open]);

  return (
    <UnsavedChangesContext.Provider value={{ dirty, setDirty }}>
      <Suspense fallback={null}>
        <RouteResetWatcher onReset={handleRouteReset} />
      </Suspense>
      {children}

      {promptState.open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-text/40 p-4"
        >
          <div
            ref={dialogRef}
            className="w-full max-w-sm rounded-xl border border-border bg-surface p-5 shadow-float space-y-4"
          >
            <div className="space-y-1">
              <h2
                id="unsaved-dialog-title"
                className="text-base font-bold tracking-tight text-text"
              >
                Leave without saving?
              </h2>
              <p className="text-xs text-muted leading-relaxed">
                You have unsaved work on this page. If you leave now, your
                changes will be lost.
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={handleStay}>
                Stay on this page
              </Button>
              <Button variant="danger" size="sm" onClick={handleLeave}>
                Leave
              </Button>
            </div>
          </div>
        </div>
      )}
    </UnsavedChangesContext.Provider>
  );
}

export function useUnsavedChangesGuard(isDirty: boolean): void {
  const { setDirty } = useContext(UnsavedChangesContext);

  useEffect(() => {
    setDirty(isDirty);
  }, [isDirty, setDirty]);

  useEffect(() => {
    return () => {
      setDirty(false);
    };
  }, [setDirty]);
}
