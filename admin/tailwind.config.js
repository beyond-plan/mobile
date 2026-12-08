/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { ink: '#0D0D0D', panel: '#1A1A1A', ivory: '#F3E6DB', muted: '#A5A5A5', leaf: '#8FBF9F', coral: '#E58B7B', line: '#303030' },
      fontFamily: { sans: ['Inter', 'sans-serif'], display: ['Manrope', 'sans-serif'] },
      boxShadow: { soft: '0 16px 50px rgba(0,0,0,.28)' }
    }
  },
  plugins: []
};
