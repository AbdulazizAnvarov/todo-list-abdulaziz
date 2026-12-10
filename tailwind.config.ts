import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        app: "var(--bg)",
        elevated: "var(--bg-elev)",
        card: "var(--card)",
        cardhover: "var(--card-hover)",
        line: "var(--line)",
        linestrong: "var(--line-strong)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        soft: "var(--soft)",
        accent: "var(--accent-text)",
        "accent-blue": "var(--accent-blue)",
        "accent-amber": "var(--accent-amber)",
        teal: {
          DEFAULT: "#14b8a6",
          bright: "#2dd4bf",
          dim: "#0d9488",
        },
        blue: {
          DEFAULT: "#3b82f6",
          bright: "#60a5fa",
          dim: "#2563eb",
        },
      },
      fontFamily: {
        sans: ["Inter Variable", "Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      borderRadius: {
        "4xl": "2rem",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(45,212,191,0.15), 0 8px 30px rgba(20,184,166,0.12)",
        card: "0 1px 2px rgba(0,0,0,0.04), 0 12px 32px rgba(2,6,23,0.06)",
        pop: "0 24px 60px rgba(2,6,23,0.35)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.55" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.45s cubic-bezier(0.22,1,0.36,1) both",
        shimmer: "shimmer 1.6s infinite",
        "pulse-soft": "pulse-soft 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
