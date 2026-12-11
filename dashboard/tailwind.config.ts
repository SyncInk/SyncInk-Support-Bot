import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      colors: {
        background: "#060812",
        surface: "var(--surface)",
        "surface-glass": "var(--surface-glass)",
        "surface-card": "#101426",
        "surface-hover": "#181e36",
        border: "var(--stroke-glass)",
        "stroke-glass": "var(--stroke-glass)",
        accent: {
          DEFAULT: "var(--accent)",
          glow: "var(--accent-glow)",
          highlight: "var(--accent-highlight)",
          cyan: "#00d4ff",
          emerald: "#10b981",
          amber: "#f59e0b",
        },
        brand: {
          50: "var(--brand-50)",
          100: "var(--brand-100)",
          200: "var(--brand-200)",
          300: "var(--brand-300)",
          400: "var(--brand-400)",
          500: "var(--brand-500)",
          600: "var(--brand-600)",
          700: "var(--brand-700)",
          800: "var(--brand-800)",
          900: "var(--brand-900)",
          950: "var(--brand-950)",
        },
        "text-hi": "var(--text-hi)",
        "text-mid": "var(--text-mid)",
        "text-lo": "var(--text-lo)",
        // Preserved semantic brand aliases
        "brand-blue": "var(--brand-500)",
        "brand-purple": "var(--brand-500)",
        "brand-violet": "var(--accent)",
        "brand-indigo": "var(--brand-400)",
        "brand-lilac": "var(--brand-200)",
        // Functional accents
        "brand-red": "#e74c3c",
        "brand-crimson": "#ff4757",
        "accent-cyan": "#00d4ff",
        "accent-emerald": "#10b981",
        "accent-amber": "#f59e0b",
      },
      boxShadow: {
        // Single restrained elevation shadow — replaces all glow variants
        subtle: "0 1px 3px 0 rgba(0, 0, 0, 0.3), 0 1px 2px -1px rgba(0, 0, 0, 0.3)",
        card: "0 4px 16px -4px rgba(0, 0, 0, 0.5)",
        elevated: "0 8px 30px -8px rgba(0, 0, 0, 0.6)",
        // Keep legacy names so existing pages compile — point to subtle values
        glow: "0 4px 16px -4px rgba(0, 0, 0, 0.5)",
        "glow-lg": "0 8px 30px -8px rgba(0, 0, 0, 0.6)",
        "glow-purple": "0 4px 16px -4px rgba(0, 0, 0, 0.5)",
        "glow-cyan": "0 4px 16px -4px rgba(0, 0, 0, 0.5)",
        "glow-green": "0 4px 16px -4px rgba(0, 0, 0, 0.5)",
      },
    },
  },
  plugins: [],
};
export default config;
