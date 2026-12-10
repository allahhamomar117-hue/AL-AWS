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
          50: '#F8FAFC',
          100: '#F1F5F9',
          500: '#475569',
          600: '#0F172A',
          700: '#0B1220',
          800: '#0F172A',
          900: '#020617',
          DEFAULT: '#0F172A',
        },
        primaryLight: '#F1F5F9',
        primaryLighter: '#F8FAFC',
        primaryDark: '#1E293B',
        primaryDarker: '#020617',
        primaryHover: '#334155',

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
