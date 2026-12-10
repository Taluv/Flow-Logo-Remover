/**
 * Pure TypeScript binary metadata preserver for JPEG, PNG, and WebP.
 * Splices original metadata segments/chunks back into Canvas-encoded image bytes
 * when exporting in the same MIME format, while normalizing EXIF Orientation to 1
 * because pixel orientation has already been baked in by createImageBitmap().
 */

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  const end = Math.min(bytes.length, offset + length);
  for (let i = offset; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function concatArrays(parts: Uint8Array[]): ArrayBuffer {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(new ArrayBuffer(total));
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out.buffer;
}

function normalizeExifOrientationInSegment(seg: Uint8Array): Uint8Array {
  // Expected APP1 Exif structure:
  // [0..1]=0xFF 0xE1, [2..3]=len, [4..9]="Exif\0\0", [10..]=TIFF header
  if (seg.length < 18) return seg;
  if (readAscii(seg, 4, 6) !== 'Exif\0\0') return seg;

  const clone = new Uint8Array(new ArrayBuffer(seg.length));
  clone.set(seg);
  const tiffStart = 10;
  const byteOrder = readAscii(clone, tiffStart, 2);
  let littleEndian: boolean;
  if (byteOrder === 'II') littleEndian = true;
  else if (byteOrder === 'MM') littleEndian = false;
  else return seg;

  const view = new DataView(clone.buffer, clone.byteOffset, clone.byteLength);
  if (tiffStart + 8 > clone.length) return seg;
  if (view.getUint16(tiffStart + 2, littleEndian) !== 42) return seg;

  const ifd0Offset = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0Abs = tiffStart + ifd0Offset;
  if (ifd0Abs + 2 > clone.length) return seg;

  const entryCount = view.getUint16(ifd0Abs, littleEndian);
  for (let i = 0; i < entryCount; i++) {
    const entryPos = ifd0Abs + 2 + i * 12;
    if (entryPos + 12 > clone.length) break;
    const tag = view.getUint16(entryPos, littleEndian);
    const type = view.getUint16(entryPos + 2, littleEndian);
    const count = view.getUint32(entryPos + 4, littleEndian);
    if (tag === 0x0112 && type === 3 && count === 1) {
      const cur = view.getUint16(entryPos + 8, littleEndian);
      if (cur !== 1) {
        view.setUint16(entryPos + 8, 1, littleEndian);
      }
      break;
    }
  }
  return clone;
}

function preserveJpegMetadata(
  origBytes: Uint8Array,
  renderedBytes: Uint8Array,
  fallback: ArrayBuffer,
): ArrayBuffer {
  if (
    origBytes.length < 4 ||
    origBytes[0] !== 0xff ||
    origBytes[1] !== 0xd8 ||
    renderedBytes.length < 4 ||
    renderedBytes[0] !== 0xff ||
    renderedBytes[1] !== 0xd8
  ) {
    return fallback;
  }

  const preservedSegments: Uint8Array[] = [];
  let pos = 2;
  while (pos + 1 < origBytes.length) {
    while (pos < origBytes.length && origBytes[pos] !== 0xff) pos++;
    while (pos < origBytes.length && origBytes[pos] === 0xff) pos++;
    if (pos >= origBytes.length) break;

    const marker = origBytes[pos];
    const segStart = pos - 1;
    pos++;

    // SOS (0xDA) or EOI (0xD9) marks start of entropy-coded data / end
    if (marker === 0xda || marker === 0xd9) break;
    // Standalone markers without length
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      continue;
    }

    if (pos + 2 > origBytes.length) break;
    const segLen = (origBytes[pos] << 8) | origBytes[pos + 1];
    if (segLen < 2 || pos + segLen > origBytes.length) break;
    const segEnd = pos + segLen;

    const isAppMetadata = marker >= 0xe1 && marker <= 0xef; // APP1..APP15
    const isComment = marker === 0xfe; // COM
    if (isAppMetadata || isComment) {
      let seg: Uint8Array = origBytes.slice(segStart, segEnd);
      if (marker === 0xe1) {
        seg = normalizeExifOrientationInSegment(seg);
      }
      preservedSegments.push(seg);
    }

    pos = segEnd;
  }

  if (preservedSegments.length === 0) {
    return fallback;
  }

  // In renderedBuffer, skip SOI (2 bytes) and any immediate APP0 (0xFFE0) segment
  let rPos = 2;
  while (
    rPos + 4 <= renderedBytes.length &&
    renderedBytes[rPos] === 0xff &&
    renderedBytes[rPos + 1] === 0xe0
  ) {
    const app0Len = (renderedBytes[rPos + 2] << 8) | renderedBytes[rPos + 3];
    if (app0Len < 2 || rPos + 2 + app0Len > renderedBytes.length) break;
    rPos += 2 + app0Len;
  }

  return concatArrays([
    new Uint8Array([0xff, 0xd8]),
    ...preservedSegments,
    renderedBytes.subarray(rPos),
  ]);
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PRESERVED_PNG_TYPES = new Set([
  'eXIf',
  'tEXt',
  'iTXt',
  'zTXt',
  'tIME',
  'iCCP',
  'pHYs',
  'cHRM',
  'gAMA',
  'sRGB',
  'caBX',
]);
const SINGLETON_PNG_TYPES = new Set([
  'sRGB',
  'gAMA',
  'cHRM',
  'pHYs',
  'iCCP',
  'tIME',
  'eXIf',
]);

function hasPngSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false;
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== PNG_SIG[i]) return false;
  }
  return true;
}

function preservePngMetadata(
  origBytes: Uint8Array,
  renderedBytes: Uint8Array,
  fallback: ArrayBuffer,
): ArrayBuffer {
  if (!hasPngSignature(origBytes) || !hasPngSignature(renderedBytes)) {
    return fallback;
  }

  const origView = new DataView(
    origBytes.buffer,
    origBytes.byteOffset,
    origBytes.byteLength,
  );
  const origChunks: Array<{ type: string; raw: Uint8Array }> = [];
  let pos = 8;
  while (pos + 12 <= origBytes.length) {
    const len = origView.getUint32(pos, false);
    const type = readAscii(origBytes, pos + 4, 4);
    const total = 12 + len;
    if (pos + total > origBytes.length) break;
    if (PRESERVED_PNG_TYPES.has(type)) {
      origChunks.push({ type, raw: origBytes.slice(pos, pos + total) });
    }
    pos += total;
    if (type === 'IEND') break;
  }

  if (origChunks.length === 0) {
    return fallback;
  }

  const renView = new DataView(
    renderedBytes.buffer,
    renderedBytes.byteOffset,
    renderedBytes.byteLength,
  );
  let rPos = 8;
  let afterIhdrPos = -1;
  const renderedTypes = new Set<string>();

  while (rPos + 12 <= renderedBytes.length) {
    const len = renView.getUint32(rPos, false);
    const type = readAscii(renderedBytes, rPos + 4, 4);
    const total = 12 + len;
    if (rPos + total > renderedBytes.length) break;
    renderedTypes.add(type);
    if (type === 'IHDR' && afterIhdrPos === -1) {
      afterIhdrPos = rPos + total;
    }
    rPos += total;
    if (type === 'IEND') break;
  }

  if (afterIhdrPos === -1) {
    return fallback;
  }

  const chunksToInsert = origChunks
    .filter((c) => !(SINGLETON_PNG_TYPES.has(c.type) && renderedTypes.has(c.type)))
    .map((c) => c.raw);

  if (chunksToInsert.length === 0) {
    return fallback;
  }

  return concatArrays([
    renderedBytes.subarray(0, afterIhdrPos),
    ...chunksToInsert,
    renderedBytes.subarray(afterIhdrPos),
  ]);
}

interface RiffChunk {
  fourcc: string;
  payload: Uint8Array;
  raw: Uint8Array;
}

function parseWebpChunks(bytes: Uint8Array): RiffChunk[] | null {
  if (
    bytes.length < 12 ||
    readAscii(bytes, 0, 4) !== 'RIFF' ||
    readAscii(bytes, 8, 4) !== 'WEBP'
  ) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: RiffChunk[] = [];
  let pos = 12;
  while (pos + 8 <= bytes.length) {
    const fourcc = readAscii(bytes, pos, 4);
    const size = view.getUint32(pos + 4, true);
    const padded = size + (size & 1);
    if (pos + 8 + size > bytes.length) break;
    const payload = bytes.subarray(pos + 8, pos + 8 + size);
    const rawLen = Math.min(bytes.length - pos, 8 + padded);
    const raw = bytes.slice(pos, pos + rawLen);
    chunks.push({ fourcc, payload, raw });
    pos += 8 + padded;
  }
  return chunks;
}

function makeEvenWebpChunk(fourcc: string, payload: Uint8Array): Uint8Array {
  const padded = payload.length + (payload.length & 1);
  const out = new Uint8Array(new ArrayBuffer(8 + padded));
  for (let i = 0; i < 4; i++) out[i] = fourcc.charCodeAt(i);
  const v = new DataView(out.buffer);
  v.setUint32(4, payload.length, true);
  out.set(payload, 8);
  return out;
}

function readWebpCanvasSize(
  chunks: RiffChunk[],
): { width: number; height: number; hasAlpha: boolean } | null {
  let hasAlpha = false;
  for (const c of chunks) {
    if (c.fourcc === 'ALPH') hasAlpha = true;
  }
  for (const c of chunks) {
    const p = c.payload;
    if (c.fourcc === 'VP8X' && p.length >= 10) {
      const w = 1 + (p[4] | (p[5] << 8) | (p[6] << 16));
      const h = 1 + (p[7] | (p[8] << 8) | (p[9] << 16));
      return { width: w, height: h, hasAlpha: hasAlpha || (p[0] & 0x10) !== 0 };
    }
    if (c.fourcc === 'VP8 ' && p.length >= 10) {
      if (p[3] === 0x9d && p[4] === 0x01 && p[5] === 0x2a) {
        const w = (p[6] | (p[7] << 8)) & 0x3fff;
        const h = (p[8] | (p[9] << 8)) & 0x3fff;
        return { width: w, height: h, hasAlpha };
      }
    }
    if (c.fourcc === 'VP8L' && p.length >= 5 && p[0] === 0x2f) {
      const bits = p[1] | (p[2] << 8) | (p[3] << 16) | (p[4] << 24);
      const w = (bits & 0x3fff) + 1;
      const h = ((bits >> 14) & 0x3fff) + 1;
      const alphaBit = ((bits >> 28) & 1) === 1;
      return { width: w, height: h, hasAlpha: hasAlpha || alphaBit };
    }
  }
  return null;
}

function preserveWebpMetadata(
  origBytes: Uint8Array,
  renderedBytes: Uint8Array,
  fallback: ArrayBuffer,
): ArrayBuffer {
  const origChunks = parseWebpChunks(origBytes);
  const renChunks = parseWebpChunks(renderedBytes);
  if (!origChunks || !renChunks) {
    return fallback;
  }

  let iccp: Uint8Array | null = null;
  let exif: Uint8Array | null = null;
  let xmp: Uint8Array | null = null;

  for (const c of origChunks) {
    if (c.fourcc === 'ICCP' && !iccp) iccp = makeEvenWebpChunk('ICCP', c.payload);
    else if (c.fourcc === 'EXIF' && !exif) exif = makeEvenWebpChunk('EXIF', c.payload);
    else if (c.fourcc === 'XMP ' && !xmp) xmp = makeEvenWebpChunk('XMP ', c.payload);
  }

  if (!iccp && !exif && !xmp) {
    return fallback;
  }

  const dims = readWebpCanvasSize(renChunks);
  if (!dims || dims.width <= 0 || dims.height <= 0) {
    return fallback;
  }

  const imageChunks = renChunks
    .filter((c) => c.fourcc === 'ALPH' || c.fourcc === 'VP8 ' || c.fourcc === 'VP8L')
    .map((c) => makeEvenWebpChunk(c.fourcc, c.payload));

  if (imageChunks.length === 0) {
    return fallback;
  }

  let flags = 0;
  if (iccp) flags |= 0x20;
  if (dims.hasAlpha) flags |= 0x10;
  if (exif) flags |= 0x08;
  if (xmp) flags |= 0x04;

  const vp8xPayload = new Uint8Array(10);
  vp8xPayload[0] = flags;
  const w1 = dims.width - 1;
  const h1 = dims.height - 1;
  vp8xPayload[4] = w1 & 0xff;
  vp8xPayload[5] = (w1 >> 8) & 0xff;
  vp8xPayload[6] = (w1 >> 16) & 0xff;
  vp8xPayload[7] = h1 & 0xff;
  vp8xPayload[8] = (h1 >> 8) & 0xff;
  vp8xPayload[9] = (h1 >> 16) & 0xff;
  const vp8xChunk = makeEvenWebpChunk('VP8X', vp8xPayload);

  const bodyParts: Uint8Array[] = [vp8xChunk];
  if (iccp) bodyParts.push(iccp);
  bodyParts.push(...imageChunks);
  if (exif) bodyParts.push(exif);
  if (xmp) bodyParts.push(xmp);

  let bodySize = 0;
  for (const p of bodyParts) bodySize += p.length;

  const header = new Uint8Array(new ArrayBuffer(12));
  header.set([0x52, 0x49, 0x46, 0x46], 0); // "RIFF"
  new DataView(header.buffer).setUint32(4, 4 + bodySize, true);
  header.set([0x57, 0x45, 0x42, 0x50], 8); // "WEBP"

  return concatArrays([header, ...bodyParts]);
}

/**
 * Preserves original embedded metadata (EXIF, XMP, IPTC, C2PA, PNG chunks, WebP chunks)
 * when re-encoding in the same image MIME type after watermark removal.
 * Falls back safely to renderedBuffer if formats differ or parsing fails.
 */
export function preserveMetadata(
  originalBuffer: ArrayBuffer,
  renderedBuffer: ArrayBuffer,
  originalMime: string,
  targetMime: string,
): ArrayBuffer {
  if (originalMime !== targetMime) {
    return renderedBuffer;
  }

  try {
    const origBytes = new Uint8Array(originalBuffer);
    const renderedBytes = new Uint8Array(renderedBuffer);

    if (targetMime === 'image/jpeg') {
      return preserveJpegMetadata(origBytes, renderedBytes, renderedBuffer);
    }
    if (targetMime === 'image/png') {
      return preservePngMetadata(origBytes, renderedBytes, renderedBuffer);
    }
    if (targetMime === 'image/webp') {
      return preserveWebpMetadata(origBytes, renderedBytes, renderedBuffer);
    }
  } catch (err) {
    console.warn('Metadata preservation skipped due to parse error:', err);
  }

  return renderedBuffer;
}
