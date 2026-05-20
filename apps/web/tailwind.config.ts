import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#08090a",
        foreground: "#f4f1ea",
        muted: "#17191d",
        "muted-foreground": "#a7a29a",
        border: "#2a2d32",
        card: "#101114",
        accent: "#c9a968",
        "accent-foreground": "#090909",
        destructive: "#ef4444"
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      boxShadow: {
        soft: "0 16px 50px rgba(0, 0, 0, 0.32)"
      }
    }
  },
  plugins: []
};

export default config;
