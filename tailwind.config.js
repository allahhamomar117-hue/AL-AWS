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
        primary: {
          50: '#EBF3FC',
          100: '#D6E6F9',
          500: '#0055C4',
          600: '#00449E',
          700: '#00337A',
          800: '#002457',
          900: '#001738',
          DEFAULT: '#00449E',
        },
        primaryLight: '#D6E6F9',
        primaryLighter: '#EBF3FC',
        primaryDark: '#00337A',
        primaryDarker: '#001738',
        primaryHover: '#0055C4',

        secondary: '#64748B',
        secondaryLight: '#9FA1A4',
        secondaryLighter: '#E2E8F0',
        secondaryDark: '#475569',

        // 🔹 Status Colors
        success: '#32DA46',
        error: '#FF2C2C',

        // 🔹 Neutral / UI
        surface: '#FFFFFF',
        background: '#F8FAFC',
      },
    },
  },

  plugins: [require('tailwindcss-animate')],
};
