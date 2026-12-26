import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Relative base: the build works from any folder or static host.
export default defineConfig({ base: './', plugins: [react()], build: { chunkSizeWarningLimit: 1600, target: 'es2022' } });
