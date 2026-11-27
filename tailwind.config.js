/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // LATIF STUDIO KRK premium palette
        navy: {
          50: '#eef3fb',
          100: '#d6e2f4',
          200: '#b3c8ec',
          300: '#83a3dd',
          400: '#527ecb',
          500: '#3360b4',
          600: '#2a4e95',
          700: '#223e77',
          800: '#1a305c',
          900: '#12224a',
          950: '#0a1530',
        },
        platinum: {
          50: '#fafbfc',
          100: '#f3f4f6',
          200: '#e5e7eb',
          300: '#d1d5db',
          400: '#9ca3af',
          500: '#6b7280',
          600: '#4b5563',
          700: '#374151',
          800: '#1f2937',
          900: '#111827',
        },
        silver: {
          100: '#e5e7eb',
          200: '#d1d5db',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
        },
        // accent for photography vs videography
        photo: {
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
        },
        video: {
          400: '#fb923c',
          500: '#f97316',
          600: '#ea580c',
        },
      },
      fontFamily: {
        sans: ['Inter var', 'Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(16,24,40,.06), 0 1px 2px rgba(16,24,40,.04)',
        'card-hover': '0 10px 30px -8px rgba(16,24,40,.15)',
        premium: '0 20px 50px -20px rgba(10,21,48,.4)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in': {
          from: { opacity: '0', transform: 'translateX(12px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in .28s ease-out',
        'slide-in': 'slide-in .3s ease-out',
      },
    },
  },
  plugins: [],
};
