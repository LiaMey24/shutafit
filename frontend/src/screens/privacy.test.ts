import { describe, expect, it, vi } from 'vitest';
import statement from './AccessibilityStatement.tsx?raw';
import privacy from './Privacy.tsx?raw';
import { emptyProfile } from '../data/newProfile';
import { toRow } from '../store/cloud';
import { useApp } from '../store/useApp';

// The test environment is plain node: the store needs a storage when it is imported.
vi.hoisted(() => {
  const mem: Record<string, string> = {};
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] } });
});

// The policy promises these things; a change to the code must change the text too.
describe('privacy policy claims', () => {
  it('uses the contact address of the accessibility statement', () => {
    const email = privacy.match(/EMAIL = '([^']+)'/)![1];
    expect(statement).toContain(`mailto:${email}`);
  });

  it('logging out forgets unmatches, so those matches can reappear', () => {
    useApp.getState().unmatch('someone');
    expect(useApp.getState().unmatched).toEqual(['someone']);
    useApp.getState().reset(); // what signOut calls
    expect(useApp.getState().unmatched).toEqual([]);
  });

  it('gender and move-in month are never sent to the server', () => {
    const row = toRow({ ...emptyProfile(), gender: 'f', moveIn: '2027-03' });
    expect(Object.keys(row)).not.toContain('gender');
    expect(Object.values(row)).not.toContain('2027-03');
    expect(Object.values(row)).not.toContain('f');
  });
});
