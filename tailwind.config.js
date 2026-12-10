/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],

  theme: {
    extend: {
      screens: {
        xs: '280px',
      },

      fontFamily: {
        cairo: ['Cairo', 'sans-serif'],
      },
      colors: {
        brand: {
          DEFAULT: '#0044AA',
          hover: '#003380',
          active: '#002866',
          light: '#EFF6FF',
          border: '#BFDBFE',
        },
        'brand-gray': {
          DEFAULT: '#B5B7BA',
          dark: '#64748B',
          light: '#F8FAFC',
        },
        primary: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          500: '#0044AA',
          600: '#0044AA',
          700: '#003380',
          800: '#002866',
          900: '#002866',
          DEFAULT: '#0044AA',
        },
        primaryLight: '#EFF6FF',
        primaryLighter: '#F8FAFC',
        primaryDark: '#002866',
        primaryDarker: '#001A40',
        primaryHover: '#003380',

        secondary: '#475569',
        secondaryLight: '#64748B',
        secondaryLighter: '#E2E8F0',
        secondaryDark: '#334155',

        success: '#059669',
        error: '#E11D48',

        // 🔹 Neutral / UI
        surface: '#FFFFFF',
        background: '#F8FAFC',
        'bg-dark': '#0F172A',
        'surface-dark': '#1E293B',
        'text-dark': '#F8FAFC',
        border: '#E2E8F0',
        'border-dark': '#334155',
      },
    },
  },

  plugins: [require('tailwindcss-animate')],
};
