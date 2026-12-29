/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Primary — Slate
        slate: {
          DEFAULT: "#2b3245",
          light:   "#3a4460",
          faint:   "#eef0f8",
        },
        // Gold — only the logo, and the one-off card
        citrus:  "#f5c842",
        "gold-ink": "#6b5509", // small gold text on white
        // Answers: yes, and maybe or waiting. No is ink-muted.
        yes:     "#1f6b45",
        maybe:   "#a9bdf5",
        // Neutrals
        ink:     "#1a1f30",
        "ink-muted": "#4a5270",
        "ink-faint": "#666d86",
        snow:    "#f2f3f6",
        surface: "#ffffff",
      },
      fontFamily: {
        sans:    ["Syne", "sans-serif"],
        display: ["Syne", "sans-serif"],
        body:    ["Plus Jakarta Sans", "sans-serif"],
      },
      borderRadius: {
        xl:  "14px",
        "2xl": "18px",
        "3xl": "24px",
      },
    },
  },
  plugins: [],
};