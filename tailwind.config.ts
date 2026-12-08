import type { Config } from 'tailwindcss';

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#102A36',
          'navy-700': '#173B4A',
          'navy-600': '#1F4D5E',
          teal: '#20A6A1',
          'teal-600': '#188F8B',
          'teal-50': '#E8F6F5',
          emerald: '#27AE83',
          'emerald-600': '#1F9670',
          'emerald-50': '#E9F7F1',
        },
        diesel: '#D97706',
        dieselbg: '#FDF3E7',
        hydrogen: '#27AE83',
        hydrogenbg: '#E9F7F1',
        danger: '#DC2626',
        warning: '#F59E0B',
        info: '#2563EB',
        app: {
          bg: 'var(--app-bg)',
          panel: 'var(--app-panel)',
          'panel-2': 'var(--app-panel-2)',
          border: 'var(--app-border)',
          text: 'var(--app-text)',
          muted: 'var(--app-muted)',
          subtle: 'var(--app-subtle)',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Outfit', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 42, 54, 0.04), 0 8px 24px -18px rgba(16, 42, 54, 0.35)',
        pop: '0 18px 50px -20px rgba(16, 42, 54, 0.45)',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in': {
          from: { opacity: '0', transform: 'translateX(12px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 220ms ease-out both',
        'slide-in': 'slide-in 200ms ease-out both',
      },
    },
  },
  plugins: [],
} satisfies Config;
