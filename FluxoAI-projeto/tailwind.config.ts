import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: "#17201b",
        mint: "#0e8f6e",
        leaf: "#d8f5e8",
        cream: "#fff9ef",
        coral: "#e45f4f",
        blue: "#3478f6"
      },
      boxShadow: {
        panel: "0 20px 70px rgba(23, 32, 27, 0.09)"
      }
    }
  },
  plugins: []
};

export default config;
