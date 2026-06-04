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
        // 🔹 Primary (Green)
        primary: '#002821',
        primaryLight: '#66B3A6',
        primaryLighter: '#B3D9D2',
        primaryDark: '#01332A',
        primaryDarker: '#001A15',
        primaryHover: '#064e3b',

        // 🔹 Secondary (Gray/Blue)
        secondary: '#566B8D',
        secondaryLight: '#AAB4C8',
        secondaryLighter: '#E1E6EF',
        secondaryDark: '#3E4F6B',

        // 🔹 Status Colors
        success: '#32DA46',
        error: '#FF2C2C',

        // 🔹 Neutral / UI
        surface: '#FFFFFF',
        background: '#F4F6F8',
      },
    },
  },

  plugins: [require('tailwindcss-animate')],
};
