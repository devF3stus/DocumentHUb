"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { fileTypeLabel } from "@/lib/files";

export interface ImageThumbnailProps {
  file: File;
  alt?: string;
}

export function ImageThumbnail({ file, alt }: ImageThumbnailProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    const id = requestAnimationFrame(() => {
      setUrl(objectUrl);
      setBroken(false);
    });
    return () => {
      cancelAnimationFrame(id);
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const typeLabel = fileTypeLabel(file.name, file.type);

  return (
    <div className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-sm border border-border bg-surface-2">
      {url && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={alt ?? file.name}
          onError={() => setBroken(true)}
          className="h-full w-full object-contain"
        />
      ) : (
        <Badge variant="neutral">{typeLabel}</Badge>
      )}
    </div>
  );
}
