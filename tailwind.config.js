/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        brand: 'var(--brand)',
        leaf: 'var(--leaf)',
        accent: 'var(--accent)',
        ink: 'var(--text)',
        muted: 'var(--text-muted)',
      },
      borderRadius: {
        neu: '1.25rem',
        'neu-lg': '1.5rem',
      },
      boxShadow: {
        'neu-raised':
          '8px 8px 16px var(--shadow-dark), -8px -8px 16px var(--shadow-light)',
        'neu-raised-sm':
          '4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light)',
        'neu-inset':
          'inset 6px 6px 12px var(--shadow-dark), inset -6px -6px 12px var(--shadow-light)',
        'neu-inset-sm':
          'inset 3px 3px 6px var(--shadow-dark), inset -3px -3px 6px var(--shadow-light)',
      },
    },
  },
  plugins: [],
};
