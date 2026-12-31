/** @type {import('tailwindcss').Config} */
// Channel theme tokens keep every surface on one navy/purple/gold palette.
// Components should use these names instead of introducing new raw colors.
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cosmic: { 950: "#07051a", 900: "#0d0a2e", 800: "#171243", 700: "#241a5e", 600: "#34247e" },
        gold: { 200: "#f6e2a8", 300: "#eecf7d", 400: "#e3b94f", 500: "#c99a2e", 600: "#a67c1f" },
      },
      fontFamily: { display: ["Georgia", "'Times New Roman'", "serif"] },
      boxShadow: {
        gold: "0 0 24px rgba(227, 185, 79, 0.18)",
        card: "0 18px 40px rgba(0, 0, 0, 0.45)",
      },
      backgroundImage: {
        "gold-gradient": "linear-gradient(135deg, #f6e2a8, #e3b94f 55%, #a67c1f)",
      },
    },
  },
  plugins: [],
};
