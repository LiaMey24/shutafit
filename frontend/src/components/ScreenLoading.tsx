import { useLayoutEffect } from 'react';
import { create } from 'zustand';
import { useT } from '../i18n';

/** How many screens are waiting for their code right now: the brand splash stays up until it is none. */
export const usePendingScreens = create(() => ({ count: 0 }));
const add = (n: number) => usePendingScreens.setState((s) => ({ count: s.count + n }));

/** Shown while a lazy screen downloads. `data-screen-loading` tells the route focus to wait (see RouteA11y). */
export default function ScreenLoading() {
  const { t } = useT();
  // A layout effect, so the splash knows before it can draw another frame.
  useLayoutEffect(() => {
    add(1);
    return () => add(-1);
  }, []);
  return (
    <p role="status" data-screen-loading className="p-8 text-center text-slate-700">
      {t('common.loading')}
    </p>
  );
}
