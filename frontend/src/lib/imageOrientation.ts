import { getExtension } from "@/lib/files";

function readExifOrientationFromTiff(view: DataView, tiffStart: number): number {
  if (tiffStart + 8 > view.byteLength) return 1;
  const byteOrder = view.getUint16(tiffStart, false);
  const littleEndian = byteOrder === 0x4949;
  if (!littleEndian && byteOrder !== 0x4d4d) return 1;

  const ifdOffset = view.getUint32(tiffStart + 4, littleEndian);
  const firstIfd = tiffStart + ifdOffset;
  if (firstIfd + 2 > view.byteLength) return 1;

  const entries = view.getUint16(firstIfd, littleEndian);
  for (let i = 0; i < entries; i += 1) {
    const entryOffset = firstIfd + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;
    const tag = view.getUint16(entryOffset, littleEndian);
    if (tag === 0x0112) {
      return view.getUint16(entryOffset + 8, littleEndian);
    }
  }
  return 1;
}

function getJpegExifOrientation(buffer: ArrayBuffer): number {
  const view = new DataView(buffer);
  if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) {
    return 1;
  }

  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;
    if (marker === 0xffe1) {
      const length = view.getUint16(offset, false);
      if (offset + 8 <= view.byteLength) {
        // Check "Exif\0\0"
        if (
          view.getUint32(offset + 2, false) === 0x45786966 &&
          view.getUint16(offset + 6, false) === 0x0000
        ) {
          return readExifOrientationFromTiff(view, offset + 8);
        }
      }
      offset += length;
    } else if ((marker & 0xff00) !== 0xff00) {
      break;
    } else if (marker === 0xffda || marker === 0xffd9) {
      break;
    } else {
      if (offset + 2 > view.byteLength) break;
      offset += view.getUint16(offset, false);
    }
  }
  return 1;
}

function getPngExifOrientation(buffer: ArrayBuffer): number {
  const view = new DataView(buffer);
  if (view.byteLength < 8) return 1;
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    view.getUint32(0, false) !== 0x89504e47 ||
    view.getUint32(4, false) !== 0x0d0a1a0a
  ) {
    return 1;
  }

  let offset = 8;
  while (offset + 12 <= view.byteLength) {
    const length = view.getUint32(offset, false);
    const type = view.getUint32(offset + 4, false);
    // "eXIf" chunk = 0x65584966
    if (type === 0x65584966) {
      return readExifOrientationFromTiff(view, offset + 8);
    }
    // "IEND" = 0x49454E44
    if (type === 0x49454e44) break;
    offset += 12 + length;
  }
  return 1;
}

/**
 * Bakes non-normal EXIF orientation (values 2–8) into pixel data for JPG/PNG
 * files using createImageBitmap + canvas, returning a new File with the same
 * name and type. Returns the original File unchanged when there is no EXIF
 * orientation or orientation is already 1, and leaves non-JPG/PNG files
 * (e.g. PDF, TIFF) untouched.
 */
export async function normalizeImageOrientation(file: File): Promise<File> {
  const ext = getExtension(file.name);
  const isJpeg =
    ext === ".jpg" || ext === ".jpeg" || file.type === "image/jpeg";
  const isPng = ext === ".png" || file.type === "image/png";

  if (!isJpeg && !isPng) {
    return file;
  }

  try {
    const headerBuf = await file.slice(0, 131_072).arrayBuffer();
    const orientation = isJpeg
      ? getJpegExifOrientation(headerBuf)
      : getPngExifOrientation(headerBuf);

    if (orientation === 1) {
      return file;
    }

    const bitmap = await createImageBitmap(file);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;

      ctx.drawImage(bitmap, 0, 0);

      const mime = isPng ? "image/png" : "image/jpeg";
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) =>
            b
              ? resolve(b)
              : reject(new Error("Failed to encode normalized image.")),
          mime,
          isPng ? undefined : 0.92
        );
      });

      return new File([blob], file.name, {
        type: mime,
        lastModified: file.lastModified,
      });
    } finally {
      bitmap.close();
    }
  } catch {
    return file;
  }
}
