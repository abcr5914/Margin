import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';

const single = !!process.env.MARGIN_SINGLE;

export default defineConfig({
  plugins: [svelte(), ...(single ? [viteSingleFile()] : [])],
  clearScreen: false,
  server: { port: 1420, strictPort: true, host: '127.0.0.1' },
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
});
