import { create } from 'zustand';

export type Theme = 'light' | 'dark';

const KEY = 'shutafit-theme';

function initial(): Theme {
  try {
    if (localStorage.getItem(KEY) === 'dark') return 'dark';
  } catch {
    /* localStorage unavailable */
  }
  // Light unless the person chose dark with the theme button; the device setting is not followed.
  return 'light';
}

function apply(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#12141f' : '#7845b5');
}

export const useTheme = create<{ theme: Theme; toggle: () => void }>((set, get) => ({
  theme: initial(),
  toggle: () => {
    const theme: Theme = get().theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* ignore */
    }
    apply(theme);
    set({ theme });
  },
}));

apply(useTheme.getState().theme);
