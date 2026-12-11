import JSZip from 'jszip';
import { preserveMetadata } from './metadataPreserver';
import {
  detectFlowWatermark,
  removeWatermarkRegion,
  type DetectionResult,
  type WatermarkParams,
  type WatermarkPresetId,
} from './watermarkEngine';

export type OutputFormatOption = 'original' | 'image/png' | 'image/jpeg' | 'image/webp';

export interface ExportOptions {
  removeLogo: boolean;
  outputFormat: OutputFormatOption;
  quality: number; // 0.5 .. 1.0
  filenameSuffix: string;
}

export interface ImageItemState {
  id: string;
  file: File;
  originalBuffer: ArrayBuffer;
  originalUrl: string;
  originalMime: string;
  width: number;
  height: number;
  sourceData: ImageData;
  detection: DetectionResult;
  presetId: WatermarkPresetId;
  params: WatermarkParams;
  removeLogo: boolean;
  cleanedData: ImageData | null;
  cleanedPreviewUrl: string | null;
  cleanedBlob: Blob | null;
  processTimeMs: number;
}

export function resolveOutputMime(
  originalMime: string,
  option: OutputFormatOption,
): string {
  if (option !== 'original') return option;
  if (
    originalMime === 'image/png' ||
    originalMime === 'image/webp' ||
    originalMime === 'image/jpeg'
  ) {
    return originalMime;
  }
  return 'image/png';
}

export function getExtensionForMime(mime: string): string {
  switch (mime) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/jpeg':
    default:
      return 'jpg';
  }
}

export function buildCleanFilename(
  originalName: string,
  mime: string,
  suffix: string,
): string {
  const dot = originalName.lastIndexOf('.');
  const base = dot > 0 ? originalName.slice(0, dot) : originalName;
  const ext = getExtensionForMime(mime);
  return `${base}${suffix}.${ext}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Không thể xuất ảnh từ Canvas'));
      },
      mime,
      mime === 'image/png' ? undefined : quality,
    );
  });
}

function imageDataToObjectUrl(imageData: ImageData): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không khởi tạo được 2D context');
  ctx.putImageData(imageData, 0, 0);
  return canvasToBlobAsync(canvas, 'image/png', 1).then((blob) =>
    URL.createObjectURL(blob),
  );
}

/**
 * Decodes an uploaded image file (respecting EXIF orientation),
 * keeps raw bytes for metadata preservation, and auto-detects any Flow/Gemini watermark.
 */
export async function analyzeUploadedImage(file: File): Promise<{
  originalBuffer: ArrayBuffer;
  width: number;
  height: number;
  sourceData: ImageData;
  originalUrl: string;
  detection: DetectionResult;
}> {
  const originalBuffer = await file.arrayBuffer();

  // Decode with EXIF orientation baked into pixels before re-encoding
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  });

  const width = bitmap.width;
  const height = bitmap.height;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    bitmap.close();
    throw new Error('Trình duyệt không hỗ trợ Canvas 2D');
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const sourceData = ctx.getImageData(0, 0, width, height);
  const detection = detectFlowWatermark(sourceData.data, width, height);
  const originalUrl = await imageDataToObjectUrl(sourceData);

  return {
    originalBuffer,
    width,
    height,
    sourceData,
    originalUrl,
    detection,
  };
}

/**
 * Applies watermark removal (if enabled), re-encodes via offscreen Canvas,
 * and preserves original metadata segments/chunks when output matches original MIME.
 */
export async function renderCleanedImage(
  item: Pick<
    ImageItemState,
    'file' | 'originalBuffer' | 'originalMime' | 'sourceData' | 'params' | 'removeLogo'
  >,
  exportOptions: Pick<ExportOptions, 'outputFormat' | 'quality'>,
): Promise<{
  cleanedData: ImageData;
  cleanedPreviewUrl: string;
  cleanedBlob: Blob;
  processTimeMs: number;
}> {
  const t0 = performance.now();
  const { width, height, data } = item.sourceData;

  const cleanedRgba = item.removeLogo
    ? removeWatermarkRegion(data, width, height, item.params)
    : new Uint8ClampedArray(data);

  const cleanedData = new ImageData(
    new Uint8ClampedArray(cleanedRgba),
    width,
    height,
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không khởi tạo được Canvas 2D');
  ctx.putImageData(cleanedData, 0, 0);

  const targetMime = resolveOutputMime(item.originalMime, exportOptions.outputFormat);

  let cleanedBlob: Blob;
  if (!item.removeLogo && exportOptions.outputFormat === 'original') {
    cleanedBlob = item.file;
  } else {
    const rawBlob = await canvasToBlobAsync(canvas, targetMime, exportOptions.quality);
    const rawOutBuffer = await rawBlob.arrayBuffer();
    const preservedBuffer = preserveMetadata(
      item.originalBuffer,
      rawOutBuffer,
      item.originalMime,
      targetMime,
    );
    cleanedBlob = new Blob([preservedBuffer], { type: targetMime });
  }

  const cleanedPreviewUrl = URL.createObjectURL(cleanedBlob);
  const processTimeMs = Math.max(1, Math.round(performance.now() - t0));

  return {
    cleanedData,
    cleanedPreviewUrl,
    cleanedBlob,
    processTimeMs,
  };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadAllAsZip(
  items: ImageItemState[],
  exportOptions: ExportOptions,
): Promise<void> {
  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const item of items) {
    const result = item.cleanedBlob
      ? { cleanedBlob: item.cleanedBlob }
      : await renderCleanedImage(item, exportOptions);
    const mime = resolveOutputMime(item.originalMime, exportOptions.outputFormat);
    let filename = buildCleanFilename(
      item.file.name,
      mime,
      exportOptions.filenameSuffix,
    );

    if (usedNames.has(filename)) {
      const dot = filename.lastIndexOf('.');
      const stem = dot > 0 ? filename.slice(0, dot) : filename;
      const ext = dot > 0 ? filename.slice(dot) : '';
      let counter = 2;
      while (usedNames.has(`${stem}_${counter}${ext}`)) counter++;
      filename = `${stem}_${counter}${ext}`;
    }
    usedNames.add(filename);
    zip.file(filename, result.cleanedBlob);
  }

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 4 },
  });
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(zipBlob, `flow_logo_remover_${stamp}.zip`);
}

interface DirectoryPickerWindow extends Window {
  showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<{
    getFileHandle: (
      name: string,
      options?: { create?: boolean },
    ) => Promise<{
      createWritable: () => Promise<{
        write: (data: Blob) => Promise<void>;
        close: () => Promise<void>;
      }>;
    }>;
  }>;
}

export function supportsDirectoryPicker(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function'
  );
}

export async function saveAllToDirectory(
  items: ImageItemState[],
  exportOptions: ExportOptions,
): Promise<number> {
  const win = window as DirectoryPickerWindow;
  if (!win.showDirectoryPicker) {
    throw new Error('Trình duyệt không hỗ trợ lưu trực tiếp vào thư mục');
  }
  const dirHandle = await win.showDirectoryPicker({ mode: 'readwrite' });
  const usedNames = new Set<string>();
  let savedCount = 0;

  for (const item of items) {
    const result = item.cleanedBlob
      ? { cleanedBlob: item.cleanedBlob }
      : await renderCleanedImage(item, exportOptions);
    const mime = resolveOutputMime(item.originalMime, exportOptions.outputFormat);
    let filename = buildCleanFilename(
      item.file.name,
      mime,
      exportOptions.filenameSuffix,
    );
    if (usedNames.has(filename)) {
      const dot = filename.lastIndexOf('.');
      const stem = dot > 0 ? filename.slice(0, dot) : filename;
      const ext = dot > 0 ? filename.slice(dot) : '';
      let counter = 2;
      while (usedNames.has(`${stem}_${counter}${ext}`)) counter++;
      filename = `${stem}_${counter}${ext}`;
    }
    usedNames.add(filename);

    const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(result.cleanedBlob);
    await writable.close();
    savedCount++;
  }

  return savedCount;
}

export function supportsNativeFileShare(): boolean {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function'
  ) {
    return false;
  }
  try {
    const probe = new File([new Uint8Array([0])], 'probe.jpg', {
      type: 'image/jpeg',
    });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareImageBlob(
  blob: Blob,
  filename: string,
  mime: string,
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unsupported';
  }
  const file = new File([blob], filename, { type: mime });
  if (
    typeof navigator.canShare === 'function' &&
    !navigator.canShare({ files: [file] })
  ) {
    return 'unsupported';
  }
  try {
    await navigator.share({ files: [file], title: filename });
    return 'shared';
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') return 'cancelled';
    return 'unsupported';
  }
}
