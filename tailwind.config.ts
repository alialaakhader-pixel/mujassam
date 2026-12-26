import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0B0C0E",
        surface: "#121418",
        surface2: "#181B21",
        olive: "#7C8F5A",
        oliveSoft: "#9BAE78",
        sand: "#E8DCC8",
        muted: "#8A8F98",
        line: "#23262D",
      },
      fontFamily: {
        arabic: ["var(--font-arabic)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        lift: "0 18px 40px -18px rgba(0,0,0,0.9)",
      },
    },
  },
  plugins: [],
};
export default config;
