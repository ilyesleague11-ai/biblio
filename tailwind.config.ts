import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--sf)",
        ink: "var(--tx)",
        muted: "var(--mu)",
        line: "var(--bd)",
        navy: "var(--nv)",
        brand: "var(--ac)",
        cyan: "var(--cy)",
        danger: "var(--rd)",
        success: "var(--gn)",
        warn: "var(--am)",
      },
    },
  },
  plugins: [],
};
export default config;
