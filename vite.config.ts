import { defineConfig } from 'vite'
import pwa from './pwa-plugin.js';

// Relative base: works on any GitHub Pages path or custom domain.
export default defineConfig({ plugins: [pwa()], base: './' })
