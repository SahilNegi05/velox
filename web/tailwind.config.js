/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        primary: "#06b6d4",
        "primary-hover": "#0891b2",
        "primary-dark": "#00dbe6",
        "primary-light": "#80f9ff",
        secondary: "#9d00ff",
        "secondary-dark": "#5a189a",
        "background-light": "#f8fcfc",
        "background-dark": "#0a0a0a", 
        "surface-dark": "#0f0f13",
        "surface-dark-lighter": "#334155",
        "surface-border": "#1e3a4a",
        "border-dark": "#1e293b",
        "text-muted": "#94a3b8",
        "text-dim": "#94a3b8",
      },
      fontFamily: {
        display: ["Space Grotesk", "sans-serif"],
        body: ["Noto Sans", "sans-serif"],
        sans: ["Noto Sans", "sans-serif"],
        mono: ["Courier New", "Courier", "monospace"],
      },
      backgroundImage: {
        'grid-pattern': "linear-gradient(to right, #1e3a4a 1px, transparent 1px), linear-gradient(to bottom, #1e3a4a 1px, transparent 1px)",
        'radial-glow': "radial-gradient(circle at center, rgba(0, 243, 255, 0.15) 0%, transparent 70%)",
        'gradient-cyan-amethyst': "linear-gradient(135deg, #00f3ff 0%, #9d00ff 100%)",
        'cyan-amethyst': "linear-gradient(135deg, #00f3ff 0%, #9d00ff 100%)",
      },
      perspective: {
        '1000': '1000px',
        '2000': '2000px',
      }
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/container-queries')
  ],
}
