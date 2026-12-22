/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#020204',
        void: '#050608',
        smoked: '#0B0C0F',
        platinum: '#F7F7FA',
        champagne: {
          DEFAULT: '#DFC9A6',
          bright: '#F2E5CE',
          muted: '#9C8A70',
        },
        gold: {
          warm: '#C49A62',
          deep: '#7D603B',
        },
        teal: {
          optical: '#86A8AA',
          subtle: '#587275',
        },
        silver: {
          DEFAULT: '#9CA3AF',
          muted: '#666B75',
        },
      },
      fontFamily: {
        sans: [
          '"Sora"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Segoe UI Variable"',
          'system-ui',
          'sans-serif',
        ],
        clock: [
          '"Space Grotesk"',
          '"Sora"',
          'system-ui',
          'sans-serif',
        ],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['"Space Grotesk"', '"SF Mono"', 'ui-monospace', 'monospace'],
      },
      borderColor: {
        silverline: 'rgba(226, 232, 240, 0.11)',
        'silverline-strong': 'rgba(226, 232, 240, 0.22)',
      },
    },
  },
  plugins: [],
};
