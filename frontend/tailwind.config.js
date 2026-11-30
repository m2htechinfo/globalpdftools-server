/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#1455A0', 50: '#EEF4FB', 100: '#D6E4F5', 600: '#1455A0', 700: '#0F4480', 800: '#0B3360' },
        violet: { DEFAULT: '#6941C6', 600: '#6941C6', 700: '#53389E' },
        accent: { DEFAULT: '#F28C28', 600: '#F28C28' }
      },
      fontFamily: { sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(16,24,40,.06), 0 4px 16px rgba(20,85,160,.08)' }
    }
  },
  plugins: []
};
