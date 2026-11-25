import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const backendUrl = process.env.API_PROXY_TARGET || "http://127.0.0.1:8001";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": { target: backendUrl, changeOrigin: true },
      "/health": { target: backendUrl, changeOrigin: true },
      "/docs": { target: backendUrl, changeOrigin: true },
      "/openapi.json": { target: backendUrl, changeOrigin: true },
    },
  },
});
