import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Where the development server sends /api requests: the Flask backend on this computer.
const backend = process.env.ART_EXHIBITOR_BACKEND || "http://127.0.0.1:5001";

export default defineConfig({
  plugins: [react()],
  // `npm run build` writes here; the backend serves it at http://localhost:5001.
  build: { outDir: "build" },
  // `npm run dev`, for working on the frontend: reloads on every change.
  server: {
    port: 3000,
    strictPort: true,
    // The page calls the API on its own address, as when the backend serves it.
    proxy: { "/api": { target: backend } },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/setupTests.js",
  },
});
