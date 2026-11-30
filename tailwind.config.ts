import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#07090f",
          900: "#0b0e17",
          850: "#10141f",
          800: "#161b29",
          700: "#222a3d",
          600: "#33405c",
        },
        accent: {
          DEFAULT: "#f5a623",
          dim: "#b87c15",
        },
        up: "#34d399",
        down: "#f87171",
        flat: "#94a3b8",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
