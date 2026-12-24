/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Weekend Chess League palette: purple + deep navy
        royal: {
          50: '#f4f2ff', 100: '#ebe6ff', 200: '#d9cfff', 300: '#bda8ff',
          400: '#9d75ff', 500: '#7f45f5', 600: '#6f27e8', 700: '#5c1cc4',
          800: '#4b1a9e', 900: '#3e1982', 950: '#250d57',
        },
        navy: {
          50: '#f2f5fa', 100: '#e2e9f5', 200: '#c3d0e9', 300: '#93a8d0',
          400: '#5d76ae', 500: '#3d5288', 600: '#2c3d6b', 700: '#243155',
          800: '#1c2743', 900: '#161e34', 950: '#0b0f1e',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Sora', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 12px rgba(22, 30, 52, 0.08)',
        'card-hover': '0 8px 28px rgba(22, 30, 52, 0.14)',
        glow: '0 0 32px rgba(127, 69, 245, 0.35)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'pulse-dot': { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.35' } },
      },
      animation: {
        'fade-in': 'fade-in 0.35s ease-out both',
        'pulse-dot': 'pulse-dot 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
