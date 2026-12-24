import { describe, expect, it } from 'vitest';
import { MAX_ZOOM, clampCrop, cropRect, fitWithin, initialCrop, panCrop, previewBox, zoomCrop } from './cropMath';

const wide = { width: 400, height: 200 };
const tall = { width: 200, height: 400 };

describe('initialCrop', () => {
  it('is the largest centered square', () => {
    expect(cropRect(initialCrop(wide), wide)).toEqual({ x: 100, y: 0, side: 200 });
    expect(cropRect(initialCrop(tall), tall)).toEqual({ x: 0, y: 100, side: 200 });
  });
});

describe('panCrop', () => {
  it('moves the picture with the drag, so the crop moves the other way', () => {
    expect(cropRect(panCrop(initialCrop(wide), 0.25, 0, wide), wide).x).toBe(50);
    expect(cropRect(panCrop(initialCrop(tall), 0, -0.25, tall), tall).y).toBe(150);
  });

  it('stops at the image edges', () => {
    expect(cropRect(panCrop(initialCrop(wide), 10, 10, wide), wide)).toEqual({ x: 0, y: 0, side: 200 });
    expect(cropRect(panCrop(initialCrop(wide), -10, -10, wide), wide)).toEqual({ x: 200, y: 0, side: 200 });
  });

  it('moves fewer source pixels when zoomed in', () => {
    const zoomed = zoomCrop(initialCrop(wide), 2, wide);
    expect(panCrop(zoomed, 0.5, 0, wide).cx).toBe(150);
  });
});

describe('zoomCrop', () => {
  it('keeps the center by default', () => {
    expect(zoomCrop(initialCrop(wide), 2, wide)).toEqual({ cx: 200, cy: 100, zoom: 2 });
  });

  it('keeps the point under the fingers in place', () => {
    const before = initialCrop(wide);
    const after = zoomCrop(before, 2, wide, 0.25, 0.75);
    const at = (c: typeof before) => {
      const r = cropRect(c, wide);
      return [r.x + 0.25 * r.side, r.y + 0.75 * r.side];
    };
    expect(at(after)).toEqual(at(before));
  });

  it('limits the zoom', () => {
    expect(zoomCrop(initialCrop(wide), 99, wide).zoom).toBe(MAX_ZOOM);
    expect(zoomCrop(initialCrop(wide), 0.1, wide)).toEqual(initialCrop(wide));
  });

  it('stays inside the image when zooming out near a corner', () => {
    const corner = panCrop(zoomCrop(initialCrop(wide), 4, wide), 99, 99, wide);
    expect(cropRect(zoomCrop(corner, 1, wide), wide)).toEqual({ x: 0, y: 0, side: 200 });
  });
});

describe('clampCrop', () => {
  it('pulls an out-of-bounds crop back in', () => {
    expect(clampCrop({ cx: -50, cy: 999, zoom: 2 }, wide)).toEqual({ cx: 50, cy: 150, zoom: 2 });
  });
});

describe('previewBox', () => {
  it('covers the frame', () => {
    expect(previewBox(initialCrop(wide), wide)).toEqual({ left: -50, top: -0, width: 200, height: 100 });
  });
});

describe('fitWithin', () => {
  it('shrinks large images and keeps the ratio', () => {
    expect(fitWithin({ width: 8000, height: 6000 }, 2000)).toEqual({ width: 2000, height: 1500 });
  });
  it('never enlarges, and never returns an empty side', () => {
    expect(fitWithin(wide, 2000)).toEqual(wide);
    expect(fitWithin({ width: 10000, height: 1 }, 100)).toEqual({ width: 100, height: 1 });
  });
});
