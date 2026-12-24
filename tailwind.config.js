/** @type {import('tailwindcss').Config} */
export default {
  content: ['./app/**/*.{ts,tsx}', './features/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['Georgia', '"Yu Mincho"', '"Hiragino Mincho ProN"', '"Noto Serif JP"', 'serif'],
        sans: ['Inter', '"Hiragino Sans"', '"Yu Gothic UI"', '"Noto Sans JP"', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: {
          50: '#101418', 100: '#30383e', 200: '#475159', 300: '#738087',
          400: '#a1abae', 500: '#b1babe', 600: '#c2c9ca', 700: '#d6dad8',
          800: '#e6e8e4', 900: '#f5f2ea', 950: '#0b0e11',
        },
        teal: {
          50: '#202f30', 100: '#293e3e', 200: '#425d5b', 300: '#7daaa4',
          400: '#87bcb4', 500: '#77afa8', 600: '#a0c9c1', 700: '#b3d8ce',
          800: '#d3ece5', 900: '#e3f5ef',
        },
        gold: {
          50: '#332d24', 100: '#403626', 200: '#604d33', 300: '#c5a36c',
          400: '#cbb185', 500: '#d2b88d', 600: '#dfc394', 700: '#ebd2a9',
          800: '#efdbbb', 900: '#fbefdc',
        },
        burgundy: {
          50: '#38252c', 100: '#482934', 200: '#613344', 300: '#864756',
          400: '#bb6877', 500: '#ed9099', 600: '#f1a5ab', 700: '#ffbabe',
          800: '#ffd6da', 900: '#ffe8ea',
        },
        sage: {
          50: '#202e28', 100: '#2a3a30', 200: '#364b3c', 300: '#547862',
          400: '#82ad91', 500: '#93bca1', 600: '#a6d0b4', 700: '#b4ddbf',
          800: '#c8e9ce', 900: '#daf3df',
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease-out',
        'slide-up': 'slideUp 0.35s cubic-bezier(0.16,1,0.3,1)',
        'slide-down': 'slideDown 0.3s ease-out',
        'scale-in': 'scaleIn 0.25s cubic-bezier(0.16,1,0.3,1)',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(16px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        slideDown: { '0%': { opacity: '0', transform: 'translateY(-12px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        scaleIn: { '0%': { opacity: '0', transform: 'scale(0.95)' }, '100%': { opacity: '1', transform: 'scale(1)' } },
        pulseSoft: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.6' } },
      },
    },
  },
  plugins: [],
};
