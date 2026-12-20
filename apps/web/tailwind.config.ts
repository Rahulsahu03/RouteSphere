import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        navy: { 900: '#0f172a', 800: '#1e293b' },
        royal: { 600: '#1d4ed8', 700: '#1e40af' },
        teal: { 600: '#0d9488', 700: '#0f766e' },
      },
    },
  },
  plugins: [],
};

export default config;
