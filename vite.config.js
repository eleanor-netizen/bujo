import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// base: './' makes all file paths relative, so the built app works
// at https://<user>.github.io/bujo/ without knowing the repo name.
export default defineConfig({
  base: './',
  plugins: [svelte()],
});
