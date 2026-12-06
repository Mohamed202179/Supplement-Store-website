import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "var(--brand-50)", 100: "var(--brand-100)", 500: "var(--brand-500)",
          600: "var(--brand-600)", 700: "var(--brand-700)", dark: "var(--brand-dark)", darker: "var(--brand-darker)",
          accent: "var(--brand-accent)",
        },
      },
      fontFamily: { sans: ["var(--font-app)", "var(--font-cairo)", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
export default config;
