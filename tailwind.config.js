/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cosmic: {
          950: '#04050D',
          900: '#070A1B',
          850: '#0A1028',
          800: '#0E1636',
          700: '#162249',
        },
        electric: {
          300: '#7DD3FC',
          400: '#38BDF8',
          500: '#3B82F6',
          600: '#2563EB',
        },
        nebula: {
          300: '#C4B5FD',
          400: '#A78BFA',
          500: '#8B5CF6',
          600: '#7C3AED',
        },
        gold: {
          300: '#F6E3A1',
          400: '#EDCB6B',
          500: '#D4AF37',
          600: '#B8921F',
        },
        success: {
          400: '#34D399',
          500: '#10B981',
        },
        warning: {
          400: '#FBBF24',
          500: '#F59E0B',
        },
        danger: {
          400: '#FB7185',
          500: '#F43F5E',
        },
      },
      fontFamily: {
        sans: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        math: ['"STIX Two Text"', 'Georgia', 'serif'],
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0) scale(1)' },
          '50%': { transform: 'translate3d(2%, -3%, 0) scale(1.05)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        glow: {
          '0%, 100%': { boxShadow: '0 0 24px -6px rgba(212, 175, 55, 0.45)' },
          '50%': { boxShadow: '0 0 36px -4px rgba(212, 175, 55, 0.7)' },
        },
      },
      animation: {
        float: 'float 18s ease-in-out infinite',
        'fade-up': 'fadeUp 0.5s cubic-bezier(0.22, 1, 0.36, 1) both',
        glow: 'glow 3.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
