/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // slate and brand flip in dark mode (values in index.css); ink never flips
        slate: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((n) => [n, v(`slate-${n}`)])),
        brand: { 50: v('brand-50'), 100: v('brand-100'), 200: v('brand-200'), 500: '#10b981', 600: v('brand-600'), 700: v('brand-700') },
        surface: v('surface'),
        ink: '#0f172a',
        action: { DEFAULT: '#047857', dark: '#065f46' },
        low: v('low'), moderate: v('moderate'), high: v('high'),
      },
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
