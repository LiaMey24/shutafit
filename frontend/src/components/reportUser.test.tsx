// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ReportUser from './ReportUser';

const state = vi.hoisted(() => ({ cloud: true, user: null as { id: string } | null }));
vi.mock('../lib/neon', () => ({
  get cloudConfigured() {
    return state.cloud;
  },
}));
vi.mock('../lib/api', () => ({ api: vi.fn() }));
vi.mock('../auth/useAuth', () => ({ useAuth: (pick: (s: typeof state) => unknown) => pick(state) }));
vi.mock('../i18n', () => ({ useT: () => ({ t: (key: string) => key }) }));

const shown = (cloud: boolean, user: string | null) => {
  Object.assign(state, { cloud, user: user ? { id: user } : null });
  return renderToStaticMarkup(<ReportUser id="u-2" name="Noa" />).includes('report.button');
};

describe('report button', () => {
  it('is shown only to a signed-in account, and not on my own profile', () => {
    expect(shown(true, 'u-1')).toBe(true);
    expect(shown(true, 'u-2')).toBe(false);
    expect(shown(true, null)).toBe(false);
    expect(shown(false, 'u-1')).toBe(false); // the offline demo
  });
});
