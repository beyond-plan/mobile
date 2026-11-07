/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // VORA is dark-theme only and uses no dark: variants. 'class' (instead of the default 'media')
  // avoids a NativeWind 4.2.7 web runtime error ("Cannot manually set color scheme, as dark mode
  // is type 'media'") thrown when stylesheets are injected into <head> in dev.
  darkMode: 'class',
  theme: {
    // Approved VORA tokens are added in F6 (from src/theme/tokens.ts).
    extend: {},
  },
  plugins: [],
};
