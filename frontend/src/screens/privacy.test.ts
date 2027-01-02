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

  it('logging out discards an unmatch that was not sent yet', () => {
    useApp.getState().unmatch('someone');
    expect(useApp.getState().unmatched).toEqual(['someone']);
    useApp.getState().reset(); // what signOut calls
    expect(useApp.getState().unmatched).toEqual([]);
  });

  it('gender and move-in month are part of the stored profile', () => {
    const row = toRow({ ...emptyProfile(), gender: 'f', moveIn: '2027-03' });
    expect(row).toMatchObject({ gender: 'f', move_in: '2027-03' });
  });

  it('logging out discards a profile change that was not saved yet', () => {
    useApp.setState({ me: emptyProfile(), profileDirty: true, saveProblem: 'retrying' });
    useApp.getState().reset(); // what signOut calls, after asking
    expect(useApp.getState()).toMatchObject({ me: null, profileDirty: false, saveProblem: null });
  });
});
