/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Rubik', 'Heebo', 'system-ui', 'sans-serif'], balloon: ['Fredoka', 'Rubik', 'Heebo', 'system-ui', 'sans-serif'] },
      colors: {
        // Brand purple from the approved Stitch design system (primary-container #6b3fa0, primary #522587).
        brand: {
          50: '#f8f1ff',
          100: '#f3eaff',
          200: '#e7dff5',
          400: '#a37bd6',
          500: '#6b3fa0',
          600: '#522587',
          700: '#3f1a6b',
        },
        // Semantic colours (never the only cue: always paired with a text label or an icon).
        // ok = required / ✓ חובה, no = excluded / ✕ לא מתאים לי, life = lifestyle ○, fem / masc = gender symbols.
        ok: { 50: '#ecfdf3', 200: '#a7e6c0', 600: '#15803d', 800: '#14532d' },
        no: { 50: '#fef1f0', 200: '#f5b5b0', 600: '#b91c1c', 800: '#7f1d1d' },
        life: { 50: '#fef9c3', 200: '#fcd34d', 600: '#b45309', 800: '#78350f' },
        fem: { 50: '#fdf2f8', 200: '#f9a8d4', 600: '#be185d', 800: '#831843' },
        masc: { 50: '#eff6ff', 200: '#93c5fd', 600: '#1d4ed8', 800: '#1e3a8a' },
        coral: { 400: '#ff8a7a', 500: '#ff6b5b', 700: '#c83a2c' },
        mint: { 200: '#b8f0d8', 700: '#186148' },
      },
    },
  },
  plugins: [],
};
