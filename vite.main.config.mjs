import { defineConfig } from 'vite';

export default defineConfig({
  resolve: {
    // Keep 'node' condition to ensure Node.js-compatible versions of modules are used
    conditions: ['node'],
  },
  build: {
    target: 'node20', // Aligning with modern Electron/Vite versions
    lib: {
      entry: 'src/main/main.js',
      formats: ['cjs'],
      fileName: () => 'main.js',
    },
    rollupOptions: {
      // Externalize all dependencies and Node.js built-ins
      external: [
        'better-sqlite3',
        'tiktok-live-connector',
        'electron',
        /^node:.*$/, // Handle node: built-ins
      ],
    },
  },
});
