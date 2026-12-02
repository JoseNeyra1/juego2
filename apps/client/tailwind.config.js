/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#110d10',
        stonepanel: '#1c1619',
        parchment: '#261e1d',
        parchmentLight: '#332724',
        goldBorder: '#8c6a43',
        amberAccent: '#fbbf24'
      }
    }
  },
  plugins: []
};
