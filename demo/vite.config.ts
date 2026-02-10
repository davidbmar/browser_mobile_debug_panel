import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  define: {
    __DEMO_PROXY_URL__: JSON.stringify(
      process.env.DEMO_PROXY_URL || ""
    ),
  },
  server: {
    fs: {
      allow: ['..'],
    },
  },
});
