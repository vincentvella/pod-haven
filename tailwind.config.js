const plugin = require("tailwindcss/plugin");
const palette = require("./constants/palette");

const channels = (hex) => hex.match(/\w\w/g).map((c) => parseInt(c, 16)).join(" ");
const variables = (colors) =>
  Object.fromEntries(Object.entries(colors).map(([name, hex]) => [`--${name}`, channels(hex)]));

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./context/**/*.{js,jsx,ts,tsx}",
    "./services/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: Object.fromEntries(
        Object.keys(palette.light).map((name) => [name, `rgb(var(--${name}) / <alpha-value>)`]),
      ),
    },
  },
  plugins: [
    plugin(({ addBase }) =>
      addBase({
        ":root": variables(palette.light),
        "@media (prefers-color-scheme: dark)": { ":root": variables(palette.dark) },
      }),
    ),
  ],
};
