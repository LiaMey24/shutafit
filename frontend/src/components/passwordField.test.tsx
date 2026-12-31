import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PasswordField from './PasswordField';

const render = (error: string) =>
  renderToStaticMarkup(<PasswordField label="Confirm" value="" onChange={() => {}} isNew confirm={{ error, onLeave: () => {} }} />);

describe('new password field', () => {
  const rules = (value: string) => renderToStaticMarkup(<PasswordField label="New" value={value} onChange={() => {}} isNew />);

  it('lists the rules before anything is typed, linked to the input', () => {
    const html = rules('');
    expect(html).toContain('aria-describedby="pw-rules"');
    expect(html.match(/data-met="false"/g)).toHaveLength(4);
  });

  it('marks what is met in words, not by colour alone', () => {
    const html = rules('abcdefgh');
    expect(html.match(/data-met="true"/g)).toHaveLength(3);
    expect(html.match(/data-met="false"/g)).toHaveLength(1);
    expect(html.match(/, מתקיימת</g)).toHaveLength(3);
    expect(html.match(/, לא מתקיימת</g)).toHaveLength(1);
    expect(html).toContain('3 מתוך 4');
    expect(rules('')).not.toContain('מתוך');
  });

  it('shows no rules at sign-in', () => {
    expect(renderToStaticMarkup(<PasswordField label="Password" value="x" onChange={() => {}} isNew={false} />)).not.toContain('pw-rules');
  });
});

describe('confirm password field', () => {
  it('has its own id and button, without the length rule of the first field', () => {
    const html = render('');
    expect(html).toContain('id="password-confirm"');
    expect(html).toContain('aria-controls="password-confirm"');
    expect(html).not.toContain('minLength');
    expect(html).not.toContain('pw-rules');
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
