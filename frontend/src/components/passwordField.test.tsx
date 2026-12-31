import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PasswordField from './PasswordField';

const render = (error: string) =>
  renderToStaticMarkup(<PasswordField label="Confirm" value="" onChange={() => {}} isNew confirm={{ error, onLeave: () => {} }} />);

describe('confirm password field', () => {
  it('has its own id and button, without the length rule of the first field', () => {
    const html = render('');
    expect(html).toContain('id="password-confirm"');
    expect(html).toContain('aria-controls="password-confirm"');
    expect(html).not.toContain('minLength');
    expect(html).not.toContain('pw-hint');
    expect(html).not.toContain('aria-invalid');
    expect(html).toContain('aria-live="polite"');
  });

  it('links a mismatch message to the input', () => {
    const html = render('no match');
    expect(html).toContain('aria-describedby="pw-mismatch"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toMatch(/id="pw-mismatch"[^>]*>no match</);
  });
});
