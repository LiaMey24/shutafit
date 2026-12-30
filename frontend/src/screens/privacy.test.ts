import { describe, expect, it } from 'vitest';
import statement from './AccessibilityStatement.tsx?raw';
import privacy from './Privacy.tsx?raw';
import { emptyProfile } from '../data/newProfile';
import { toRow } from '../store/cloud';

// The policy promises these things; a change to the code must change the text too.
describe('privacy policy claims', () => {
  it('uses the contact address of the accessibility statement', () => {
    const email = privacy.match(/EMAIL = '([^']+)'/)![1];
    expect(statement).toContain(`mailto:${email}`);
  });

  it('gender and move-in month are never sent to the server', () => {
    const row = toRow({ ...emptyProfile(), gender: 'f', moveIn: '2027-03' });
    expect(Object.keys(row)).not.toContain('gender');
    expect(Object.values(row)).not.toContain('2027-03');
    expect(Object.values(row)).not.toContain('f');
  });
});
