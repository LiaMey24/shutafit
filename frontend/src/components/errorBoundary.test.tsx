import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { he } from '../i18n/he';
import ErrorBoundary from './ErrorBoundary';

// The test environment is plain node, where React cannot catch a render error, so the two steps are checked directly.
it('shows its children, and after a crash a message with a reload button', () => {
  const boundary = new ErrorBoundary({ children: 'the app' });
  expect(boundary.render()).toBe('the app');
  boundary.state = ErrorBoundary.getDerivedStateFromError();
  const html = renderToStaticMarkup(<>{boundary.render()}</>);
  expect(html).toContain(he.crash.title);
  expect(html).toMatch(new RegExp(`<button type="button"[^>]*>${he.crash.reload}</button>`));
});
