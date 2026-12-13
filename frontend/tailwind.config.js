module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Palette from the Ref-display / Ref-wallets mockups
        chrome: "#cccccc", // header bar, inputs, close button
        panel: "#444444", // control panel background
        ink: "#4a4a5a", // text inside light inputs
      },
    },
  },
  plugins: [],
};
