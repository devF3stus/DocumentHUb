import { getExtension } from "@/lib/files";

export const MAX_SCAN_PAGES = 20;

export function isPdfFile(file: File): boolean {
  return getExtension(file.name) === ".pdf" || file.type === "application/pdf";
}

export function isImagePdfCompatible(file: File): boolean {
  const ext = getExtension(file.name);
  return (
    ext === ".png" ||
    ext === ".jpg" ||
    ext === ".jpeg" ||
    file.type === "image/png" ||
    file.type === "image/jpeg"
  );
}

/**
 * Rotates an image file clockwise by `degrees` (typically 90) on a canvas.
 * `createImageBitmap` honors EXIF orientation by default, so the resulting
 * File has upright pixels baked in for both previews and OpenCV/Tesseract.
 */
export async function rotateImageFile(
  file: File,
  degrees: 90 | 180 | 270 = 90
): Promise<File> {
  const bitmap = await createImageBitmap(file);
  try {
    const swap = degrees === 90 || degrees === 270;
    const canvas = document.createElement("canvas");
    canvas.width = swap ? bitmap.height : bitmap.width;
    canvas.height = swap ? bitmap.width : bitmap.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not initialize image canvas.");
    }

    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((degrees * Math.PI) / 180);
    ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);

    const ext = getExtension(file.name);
    const usePng = ext === ".png" || file.type === "image/png";
    const mime = usePng ? "image/png" : "image/jpeg";
    const targetName =
      ext === ".tif" || ext === ".tiff"
        ? file.name.replace(/\.[^.]+$/, ".png")
        : file.name;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Failed to encode rotated image."))),
        mime,
        usePng ? undefined : 0.92
      );
    });

    return new File([blob], targetName, {
      type: mime,
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}

export function getScanDefaultStem(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `scan-${y}-${m}-${d}`;
}
