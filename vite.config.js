import { defineConfig } from 'vite';

// BASE_PATH sættes kun, når GitHub bygger spillet til nettet: der ligger det under
// /<repo-navn>/ i stedet for roden. Lokalt (npm run dev, tests) er det stadig '/'.
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  server: { port: 5173 },
  test: { environment: 'node' },
});
