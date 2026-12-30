import path from 'node:path';
import basicSsl from '@vitejs/plugin-basic-ssl';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// In dev the API is proxied under /api so cookies and signed file URLs are same-origin.
// `npm run dev:mobile` serves over HTTPS on the local network: phones only allow the live
// camera and motion sensors on secure origins.
const mobile = process.env.MOBILE === '1';

export default defineConfig({
  plugins: [react(), tailwindcss(), ...(mobile ? [basicSsl({ name: 'clinifotos-dev' })] : [])],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  server: {
    // HTTPS mobile mode gets its own port so http://localhost:5173 is always the plain web app.
    port: mobile ? 5174 : 5173,
    strictPort: true,
    host: mobile ? true : undefined,
    proxy: {
      '/api': {
        target: 'http://localhost:3333',
        changeOrigin: true,
        rewrite: (url) => url.replace(/^\/api/, ''),
      },
    },
  },
});
