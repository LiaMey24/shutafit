import { expect, it } from 'vitest';
import { validPhoto } from './routes.js';

it('accepts no photo or an embedded picture', () => {
  for (const ok of [null, 'data:image/jpeg;base64,/9j/4AAQ', 'data:image/png;base64,iVBORw0K', 'data:image/webp;base64,UklGRg==']) expect(validPhoto(ok)).toBe(ok);
});

it('refuses web addresses and every other kind of value', () => {
  for (const bad of ['https://evil.example.test/x.png', '//evil.example.test/x.png', '', ' data:image/jpeg;base64,/9j/', 'https://evil.example.test/?data:image/jpeg;base64,/9j/', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PGI+', 7, {}, ['data:image/jpeg;base64,/9j/']]) {
    expect(() => validPhoto(bad)).toThrow();
  }
});
