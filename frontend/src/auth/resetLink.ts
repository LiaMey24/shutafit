/**
 * The link in the reset email returns to `/?reset-password=1&token=…` (or `&error=INVALID_TOKEN` when it
 * expired). The marker is a query and not a `#/` route, so nothing on the way can drop the screen. It is read
 * before the router starts and removed from the address at once; the token is kept in memory only.
 */
const MARKER = 'reset-password';
let token: string | null = null;

/** Where the login service sends the person after they open the emailed link. */
export const resetRedirectUrl = (loc: Pick<Location, 'origin' | 'pathname'> = window.location) => `${loc.origin}${loc.pathname}?${MARKER}=1`;

export function captureResetLink(loc: Pick<Location, 'search' | 'pathname'> = window.location, history: Pick<History, 'replaceState'> = window.history): void {
  const query = new URLSearchParams(loc.search);
  if (!query.has(MARKER)) return;
  token = query.has('error') ? null : query.get('token');
  history.replaceState(null, '', `${loc.pathname}#/reset-password`);
}

export const resetToken = () => token;
export const clearResetToken = () => {
  token = null;
};
