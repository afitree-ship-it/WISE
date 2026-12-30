/** Tailwind is compiled when the site is built, so phones only download the classes that are used. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Anuphan', 'Cairo', 'sans-serif'],
      },
      animation: {
        'ring-expand': 'ring-expand 1s cubic-bezier(0, 0, 0.2, 1) infinite',
        'flow-line': 'flow-line 3s linear infinite',
        'navbar-wave': 'move-wave 22s linear infinite',
        'navbar-wave-slow': 'move-wave 30s linear infinite',
        'scan-line': 'scan 8s linear infinite',
        'pulse-soft': 'pulse-soft 4s ease-in-out infinite',
        'loading-bar': 'loading-bar 1.5s cubic-bezier(0.4, 0, 0.2, 1) infinite',
        'spin-reverse': 'spin-reverse 1s linear infinite',
      },
      keyframes: {
        'spin-reverse': {
          'from': { transform: 'rotate(360deg)' },
          'to': { transform: 'rotate(0deg)' }
        },
        'loading-bar': {
          '0%': { left: '-40%', width: '40%' },
          '100%': { left: '100%', width: '40%' }
        },
        'flow-line': {
          '0%': { 'background-position': '0% 50%' },
          '100%': { 'background-position': '200% 50%' },
        },
        'scan': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(300%)' }
        },
        'pulse-soft': {
          '0%, 100%': { opacity: 0.3, transform: 'scale(1)' },
          '50%': { opacity: 0.8, transform: 'scale(1.1)' }
        }
      }
    },
  },
};
