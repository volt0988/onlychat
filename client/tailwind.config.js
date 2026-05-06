/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: "#4f46e5",
          hover: "#4338ca",
          soft: "#eef2ff",
          ring: "#c7d2fe",
          ink: "#312e81",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.03)",
        soft: "0 10px 30px -12px rgba(15, 23, 42, 0.12), 0 4px 10px -6px rgba(15, 23, 42, 0.06)",
        bubble: "0 1px 2px rgba(15, 23, 42, 0.05)",
        focus: "0 0 0 3px rgba(99, 102, 241, 0.18)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: 0, transform: "translateY(4px)" },
          to: { opacity: 1, transform: "translateY(0)" },
        },
        "pulse-dot": {
          "0%, 100%": { opacity: 1, transform: "scale(1)" },
          "50%": { opacity: 0.55, transform: "scale(0.88)" },
        },
        "modal-in": {
          from: { opacity: 0, transform: "scale(0.96) translateY(6px)" },
          to: { opacity: 1, transform: "scale(1) translateY(0)" },
        },
        "backdrop-in": {
          from: { opacity: 0 },
          to: { opacity: 1 },
        },
      },
      animation: {
        "fade-in": "fade-in 180ms ease-out both",
        "pulse-dot": "pulse-dot 1.8s ease-in-out infinite",
        "modal-in": "modal-in 180ms cubic-bezier(0.2, 0.8, 0.2, 1) both",
        "backdrop-in": "backdrop-in 160ms ease-out both",
      },
    },
  },
  plugins: [],
};
