/** @type {import('tailwindcss').Config} */

// Quiet on purpose. The page is nearly white and nearly grey, one muted slate
// does all the actions, and gold (from the gryphon's beak) only ever appears as
// a thin line. The courses are the one place with colour: see lib/paint.js.
// Stock Tailwind colours are replaced, not extended.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      white: '#FFFFFF',
      ground: '#F8F8F6',
      wash: '#F2F2EF',
      line: { DEFAULT: '#E5E5E1', strong: '#8E9298' },
      ink: { DEFAULT: '#2B2F36', mid: '#646973', faint: '#6A6F78' },
      navy: { DEFAULT: '#3A475C', soft: '#2C3747' },
      blue: { DEFAULT: '#48658F', pale: '#EDF1F6' },
      gold: { DEFAULT: '#D3AA5A', pale: '#F8F3E7' },
      bad: { DEFAULT: '#9B4238', pale: '#F8EEEC' },
      good: { DEFAULT: '#3B6853', pale: '#ECF3EF' },
    },
    fontFamily: { sans: ['"Instrument Sans Variable"', '"Instrument Sans"', 'system-ui', 'sans-serif'] },
    fontSize: {
      xs: ['0.75rem', '1rem'],
      sm: ['0.875rem', '1.25rem'],
      base: ['1rem', '1.55rem'],
      lg: ['1.125rem', '1.7rem'],
      xl: ['1.375rem', '1.75rem'],
      '2xl': ['1.75rem', '2.1rem'],
      '3xl': ['clamp(1.75rem, 1.4rem + 1.4vw, 2.5rem)', '1.18'],
      '4xl': ['clamp(2rem, 1.3rem + 2.8vw, 3.6rem)', '1.14'],
      '5xl': ['clamp(2.3rem, 1rem + 5.2vw, 5.1rem)', '1.12'],
    },
    borderRadius: { none: '0', sm: '4px', DEFAULT: '8px', lg: '14px', full: '9999px' },
    extend: { maxWidth: { page: '76rem' } },
  },
  plugins: [],
}
