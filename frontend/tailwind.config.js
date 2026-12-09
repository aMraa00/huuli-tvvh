/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#142D4E', 50: '#EEF2F8', 100: '#D6E0EE', 600: '#1C3B66', 700: '#142D4E', 800: '#0E2139', 900: '#091628' },
        secondary: { DEFAULT: '#2563EB', 50: '#EFF5FF', 100: '#DBE7FE', 600: '#2563EB', 700: '#1D4ED8' },
        accent: { DEFAULT: '#D4AF37', 50: '#FBF6E6', 100: '#F5E9BF', 600: '#B8952A', 700: '#8F7320' },
        // index.css дахь :root / .dark хувьсагчаар загвар солигдоно
        surface: 'rgb(var(--c-surface) / <alpha-value>)',
        card: 'rgb(var(--c-card) / <alpha-value>)',
        ink: { DEFAULT: 'rgb(var(--c-ink) / <alpha-value>)', muted: 'rgb(var(--c-ink-muted) / <alpha-value>)' },
        success: { DEFAULT: '#16A34A', 50: '#ECFDF3' },
        danger: { DEFAULT: '#DC2626', 50: '#FEF2F2' }
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans"', 'system-ui', 'sans-serif'],
        reader: ['"Noto Sans"', 'Inter', 'system-ui', 'sans-serif']
      },
      minHeight: { touch: '44px' },
      minWidth: { touch: '44px' },
      boxShadow: { card: '0 1px 2px rgba(15,23,42,.06), 0 1px 3px rgba(15,23,42,.08)' },
      spacing: { 'safe-b': 'env(safe-area-inset-bottom)', 'safe-t': 'env(safe-area-inset-top)' }
    }
  },
  plugins: []
};
