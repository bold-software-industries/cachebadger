import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/admin/",
  build: {
    outDir: "dist",
  },
  server: {
    proxy: {
      "/records": "http://localhost:5050",
      "/subscribe": "http://localhost:5050",
      "/subscriptions": "http://localhost:5050",
    },
  },
});
