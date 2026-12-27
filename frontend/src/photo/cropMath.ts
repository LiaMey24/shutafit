/**
 * Pure crop geometry for the square profile picture.
 * The crop is a square described in the source image's own pixels: its center (cx, cy) and a zoom,
 * where zoom 1 is the largest square that fits. Movements are fractions of the on-screen frame,
 * so nothing here depends on the display size.
 */
export interface Size {
  width: number;
  height: number;
}

export interface Crop {
  cx: number;
  cy: number;
  zoom: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Side of the cropped square, in source pixels. */
export const cropSide = (img: Size, zoom: number) => Math.min(img.width, img.height) / zoom;

/** Keeps the zoom in range and the square fully inside the image, so no empty edges can be saved. */
export function clampCrop(crop: Crop, img: Size): Crop {
  const zoom = clamp(crop.zoom, MIN_ZOOM, MAX_ZOOM);
  const half = cropSide(img, zoom) / 2;
  return { zoom, cx: clamp(crop.cx, half, img.width - half), cy: clamp(crop.cy, half, img.height - half) };
}

export const initialCrop = (img: Size): Crop => ({ cx: img.width / 2, cy: img.height / 2, zoom: MIN_ZOOM });

/** Moves the picture inside the frame; dx, dy are fractions of the frame (positive = right / down). */
export function panCrop(crop: Crop, dx: number, dy: number, img: Size): Crop {
  const side = cropSide(img, crop.zoom);
  return clampCrop({ ...crop, cx: crop.cx - dx * side, cy: crop.cy - dy * side }, img);
}

/** Changes the zoom while the image point under (fx, fy) stays put; 0.5, 0.5 is the frame's center. */
export function zoomCrop(crop: Crop, zoom: number, img: Size, fx = 0.5, fy = 0.5): Crop {
  const next = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
  const shrink = cropSide(img, crop.zoom) - cropSide(img, next);
  return clampCrop({ zoom: next, cx: crop.cx + (fx - 0.5) * shrink, cy: crop.cy + (fy - 0.5) * shrink }, img);
}

/** The square to copy from the source image. */
export function cropRect(crop: Crop, img: Size) {
  const side = cropSide(img, crop.zoom);
  return { x: crop.cx - side / 2, y: crop.cy - side / 2, side };
}

/** Position of the whole image relative to the frame, in percent, for the live preview. */
export function previewBox(crop: Crop, img: Size) {
  const { x, y, side } = cropRect(crop, img);
  return { left: (-x / side) * 100, top: (-y / side) * 100, width: (img.width / side) * 100, height: (img.height / side) * 100 };
}

/** Scales a size down (never up) so its longer side is at most `max`. */
export function fitWithin(size: Size, max: number): Size {
  const scale = Math.min(1, max / Math.max(size.width, size.height));
  return { width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)) };
}
