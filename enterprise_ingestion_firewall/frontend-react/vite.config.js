import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

<<<<<<< HEAD
// During development, Vite forwards API calls to FastAPI, so the browser
// only ever talks to one address (http://localhost:5173) and CORS never matters.
const BACKEND_URL = "http://127.0.0.1:8000";
=======
const backendUrl = process.env.API_PROXY_TARGET || "http://127.0.0.1:8001";
>>>>>>> fbc3a8a (Added React frontend and conversation management)

export default defineConfig({
  plugins: [react()],
  server: {
<<<<<<< HEAD
    port: 5173,
    proxy: {
      "/api": BACKEND_URL,
      "/health": BACKEND_URL,
=======
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": { target: backendUrl, changeOrigin: true },
      "/health": { target: backendUrl, changeOrigin: true },
      "/docs": { target: backendUrl, changeOrigin: true },
      "/openapi.json": { target: backendUrl, changeOrigin: true },
>>>>>>> fbc3a8a (Added React frontend and conversation management)
    },
  },
});
