import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Defaults to localhost for `npm run dev` on the host; docker-compose overrides
// this to the `backend` service name, since containers can't reach each other via localhost.
const backendUrl = process.env.BACKEND_URL ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": backendUrl,
      "/uploads": backendUrl,
      "/ws": { target: backendUrl.replace("http", "ws"), ws: true },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/setupTests.ts",
  },
});
