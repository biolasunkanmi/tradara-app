/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          light: 'rgb(var(--color-brand-accent) / <alpha-value>)',
          DEFAULT: 'rgb(var(--color-brand-primary) / <alpha-value>)',
          dark: 'rgb(var(--color-brand-navy) / <alpha-value>)',
          navy: 'rgb(var(--color-brand-navy) / <alpha-value>)',
          royal: 'rgb(var(--color-brand-primary) / <alpha-value>)',
          cyan: 'rgb(var(--color-brand-accent) / <alpha-value>)',
        },
        page: 'rgb(var(--color-page) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        'surface-elevated': 'rgb(var(--color-surface-elevated) / <alpha-value>)',
        'surface-muted': 'rgb(var(--color-surface-muted) / <alpha-value>)',
        'text-primary': 'rgb(var(--color-text-primary) / <alpha-value>)',
        'text-secondary': 'rgb(var(--color-text-secondary) / <alpha-value>)',
        'text-muted': 'rgb(var(--color-text-muted) / <alpha-value>)',
        border: 'rgb(var(--color-border) / <alpha-value>)',
        'border-strong': 'rgb(var(--color-border-strong) / <alpha-value>)',
        success: 'rgb(var(--color-success) / <alpha-value>)',
        warning: 'rgb(var(--color-warning) / <alpha-value>)',
        error: 'rgb(var(--color-error) / <alpha-value>)',
      }
    },
  },
  plugins: [],
}