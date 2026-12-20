import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ivory: { DEFAULT: "#faf8f3", 100: "#f4f0e6", 200: "#ebe4d4" },
        ink: { DEFAULT: "#111111", 600: "#3b3b3b", 400: "#6b6b6b", 300: "#9a9a9a" },
        gold: { DEFAULT: "#b08d57", 600: "#8f6f3f", 100: "#f3ead9" },
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        khmer: ["var(--font-khmer)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
