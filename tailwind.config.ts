import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0a0a0c",
          925: "#0d0e12",
          900: "#101116",
          800: "#15171f",
          750: "#191c26",
          700: "#1d2130",
          600: "#262b3d",
          500: "#2f3650",
          400: "#3b4364",
        },
        accent: {
          DEFAULT: "#7c5cff",
          soft: "#a594ff",
          glow: "#6c4eff",
          mint: "#7cf0c6",
        },
        signal: {
          green: "#3ddc97",
          amber: "#f5b14a",
          red: "#ff6b6b",
        },
      },
      fontFamily: {
        sans: ['"Geist"', "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Inter", "sans-serif"],
        display: ['"Geist"', '"Inter"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"Geist Mono"', "ui-monospace", "Menlo", "monospace"],
      },
      letterSpacing: { tightest: "-0.04em" },
      opacity: {
        "12": "0.12",
        "15": "0.15",
        "22": "0.22",
        "35": "0.35",
        "45": "0.45",
        "55": "0.55",
        "65": "0.65",
        "85": "0.85",
      },
    },
  },
  plugins: [],
};
export default config;
