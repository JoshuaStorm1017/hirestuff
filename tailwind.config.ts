import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dce8ff',
          200: '#bad4ff',
          300: '#8fb8ff',
          400: '#5f93ff',
          500: '#3a6fff',
          600: '#264ce0',
          700: '#1e3ab3',
          800: '#1c3390',
          900: '#1b2f74',
        },
      },
    },
  },
  plugins: [],
};

export default config;
