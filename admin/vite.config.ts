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
      "/records": "http://localhost:3000",
      "/subscribe": "http://localhost:3000",
      "/subscriptions": "http://localhost:3000",
    },
  },
});
