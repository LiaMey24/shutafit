import { Component, useEffect, useRef, type ReactNode } from 'react';
import { useT } from '../i18n';

function ErrorScreen() {
  const { t } = useT();
  const heading = useRef<HTMLHeadingElement>(null);
  // The screen that had focus is gone: move it here, so it is not lost.
  useEffect(() => heading.current?.focus(), []);
  return (
    <main className="mx-auto flex min-h-dvh max-w-[430px] flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <div role="alert">
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-extrabold text-brand-700">{t('crash.title')}</h1>
        <p className="mt-2 text-slate-700">{t('crash.body')}</p>
      </div>
      <button type="button" onClick={() => window.location.reload()} className="mt-6 min-h-[48px] rounded-2xl bg-brand-700 px-6 font-bold text-white">
        {t('crash.reload')}
      </button>
    </main>
  );
}

/** Shows a message instead of a white screen when rendering crashes. React can only catch this in a class. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <ErrorScreen /> : this.props.children;
  }
}
