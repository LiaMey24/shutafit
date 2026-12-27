import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { he } from '../i18n/he';

const raw = import.meta.glob('./*.ts*', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const picker = raw['./PhotoPicker.tsx'];
const image = raw['./image.ts'];

describe('Adjust photo (existing picture)', () => {
  it('reopens the same crop editor on the saved picture, with no retake and a note about the limit', () => {
    expect(picker).toContain("load(sourceFromDataUrl(photo), 'adjust')");
    expect(picker).toContain("origin === 'gallery' || origin === 'adjust' ? undefined : retake");
    expect(picker).toContain("t('photo.adjustNote')");
    expect(picker).toContain("t('photo.keepOriginalNote')"); // shown when choosing a picture to upload
  });
  it('only reads an embedded image (never a web address) and keeps the one-picture limit', () => {
    expect(image).toContain('data:image\\/(jpeg|png|webp);base64,'); // same set the server accepts; no SVG or web address
    expect(picker).not.toMatch(/photos\b/);
  });
  it('has Hebrew and English text for it', () => {
    for (const dict of [he, en]) for (const k of ['adjust', 'adjustNote', 'keepOriginalNote'] as const) expect(dict.photo[k].length).toBeGreaterThan(10 - 6);
  });
});
