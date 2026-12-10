"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

interface PendingFilesContextValue {
  pendingFiles: File[];
  setPendingFiles: (files: File[]) => void;
  clearPendingFiles: () => void;
}

const PendingFilesContext = createContext<PendingFilesContextValue | null>(null);

export function PendingFilesProvider({ children }: { children: ReactNode }) {
  const [pendingFiles, setPendingFilesState] = useState<File[]>([]);

  const setPendingFiles = useCallback((files: File[]) => {
    setPendingFilesState(files);
  }, []);

  const clearPendingFiles = useCallback(() => {
    setPendingFilesState([]);
  }, []);

  return (
    <PendingFilesContext.Provider
      value={{ pendingFiles, setPendingFiles, clearPendingFiles }}
    >
      {children}
    </PendingFilesContext.Provider>
  );
}

export function usePendingFiles(): PendingFilesContextValue {
  const ctx = useContext(PendingFilesContext);
  if (!ctx) {
    return {
      pendingFiles: [],
      setPendingFiles: () => {},
      clearPendingFiles: () => {},
    };
  }
  return ctx;
}
