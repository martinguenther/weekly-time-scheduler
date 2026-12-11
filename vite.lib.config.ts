import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: "build/library-entry.ts",
      formats: ["es"],
      fileName: "index",
      cssFileName: "style",
    },
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      external: ["react", "react/jsx-runtime"],
    },
  },
});
