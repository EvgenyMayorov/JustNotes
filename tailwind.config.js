const c = (name) => `rgb(var(--${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: c('bg'),
        card: c('card'),
        sep: c('sep'),
        ink: c('ink'),
        ink2: c('ink2'),
        mute: c('mute'),
        fill: c('fill'),
        accent: c('accent'),
        'accent-pressed': c('accent-pressed'),
        'accent-tint': c('accent-tint'),
        'folder-yellow': c('folder-yellow'),
        'folder-glow': c('folder-glow'),
        highlight: c('highlight'),
        'on-accent': c('on-accent'),
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
      },
      transitionTimingFunction: {
        ios: 'cubic-bezier(0.32, 0.72, 0, 1)',
      },
    },
  },
  plugins: [],
}
