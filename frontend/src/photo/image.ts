import type { MessageKey } from '../i18n';
import { cropRect, fitWithin, type Crop, type Size } from './cropMath';

/** Side of the saved picture. */
const OUTPUT_SIDE = 512;
/** Working copy: enough for a sharp 512px crop at full zoom, small enough for a phone's memory. */
const WORK_SIDE = 2048;
const MAX_FILE_MB = 30;
/** Upper limit for the saved data URL (localStorage holds about 5M characters in total). */
const MAX_DATA_URL = 160_000;

/** An error with the dictionary key of the text to show the user. */
export class PhotoError extends Error {
  constructor(readonly key: MessageKey, readonly params?: Record<string, number>) {
    super(key);
  }
}
const unreadable = () => new PhotoError('photo.errUnreadable');

/** A re-encoded, upright, downscaled copy of the chosen photo. Free it with `releaseSource`. */
export interface PhotoSource extends Size {
  canvas: HTMLCanvasElement;
  /** Object URL for the on-screen preview. */
  url: string;
}

function newCanvas({ width, height }: Size) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw unreadable();
  // JPEG has no transparency: without this, transparent PNG areas turn black.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

async function toSource(image: CanvasImageSource, natural: Size): Promise<PhotoSource> {
  if (!natural.width || !natural.height) throw unreadable();
  const size = fitWithin(natural, WORK_SIDE);
  const { canvas, ctx } = newCanvas(size);
  ctx.drawImage(image, 0, 0, size.width, size.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
  if (!blob) throw unreadable();
  return { canvas, url: URL.createObjectURL(blob), ...size };
}

export function releaseSource(source: PhotoSource) {
  URL.revokeObjectURL(source.url);
  // Safari keeps canvas memory until the canvas is emptied.
  source.canvas.width = source.canvas.height = 0;
}

/** Reads a chosen file. <img> applies the EXIF orientation, so the copy is already upright. */
export async function sourceFromFile(file: File): Promise<PhotoSource> {
  // Some systems report no type for HEIC; decoding decides for those.
  if (file.type && !file.type.startsWith('image/')) throw new PhotoError('photo.errNotImage');
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new PhotoError('photo.errTooBig', { n: MAX_FILE_MB });
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((done, fail) => {
      img.onload = () => done();
      img.onerror = () => fail(unreadable());
      img.src = url;
    });
    return await toSource(img, { width: img.naturalWidth, height: img.naturalHeight });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * The saved picture as a working copy, to adjust it again. Only the saved (already cropped) picture is available, so the crop
 * can only move and zoom inside it; the original file is not kept.
 */
export async function sourceFromDataUrl(url: string): Promise<PhotoSource> {
  // Only the embedded pictures the server itself accepts (JPEG, PNG or WebP); never a web address or another image type such as SVG.
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(url)) throw unreadable();
  const img = new Image();
  await new Promise<void>((done, fail) => {
    img.onload = () => done();
    img.onerror = () => fail(unreadable());
    img.src = url;
  });
  return toSource(img, { width: img.naturalWidth, height: img.naturalHeight });
}

export const sourceFromVideo = (video: HTMLVideoElement) =>
  toSource(video, { width: video.videoWidth, height: video.videoHeight });

/** The final picture: a square JPEG data URL, without any of the original file's metadata. */
export function exportCrop(source: PhotoSource, crop: Crop): string {
  const { x, y, side } = cropRect(crop, source);
  const out = Math.max(1, Math.min(OUTPUT_SIDE, Math.round(side)));
  const { canvas, ctx } = newCanvas({ width: out, height: out });
  ctx.drawImage(source.canvas, x, y, side, side, 0, 0, out, out);
  let quality = 0.86;
  let data = canvas.toDataURL('image/jpeg', quality);
  while (data.length > MAX_DATA_URL && quality > 0.5) {
    quality -= 0.1;
    data = canvas.toDataURL('image/jpeg', quality);
  }
  return data;
}
