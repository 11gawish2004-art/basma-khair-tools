import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base يسمح بالنشر على GitHub Pages تحت /basma-khair-tools/
export default defineConfig({
  base: process.env.GH_PAGES ? '/basma-khair-tools/' : '/',
  plugins: [react()],
});
