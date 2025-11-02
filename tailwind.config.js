/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
  extend: {
  animation: {
    'spin-slow': 'spin 3s linear infinite',
    'wiggle': 'wiggle 1.5s ease-in-out infinite',
    'wiggle-delay': 'wiggle 1.5s ease-in-out infinite 0.75s',
    'gradient': 'gradient 3s ease infinite',
    'fade-in': 'fadeIn 0.5s ease-out',
    'fade-in-slow': 'fadeIn 1.5s ease-out',
  },
  keyframes: {
    wiggle: {
      '0%, 100%': { transform: 'rotate(-6deg)' },
      '50%': { transform: 'rotate(6deg)' },
    },
    gradient: {
      '0%, 100%': { 'background-position': '0% 50%' },
      '50%': { 'background-position': '100% 50%' },
    },
    fadeIn: {
      '0%': { opacity: 0 },
      '100%': { opacity: 1 },
    },
    
  },
}

}

