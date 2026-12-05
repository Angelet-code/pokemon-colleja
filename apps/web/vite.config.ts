/**
 * Dev server and builds of the web app.
 *
 *   - Default (`npm run dev`, `npm run build`): the web of the local server. In development,
 *     `/api`, `/ws` and `/sprites` go to the server (apps/server, port 3001).
 *   - `--mode static` (`npm run build:static`, ADR-0030): the static web, with the app's logic
 *     in a worker of the page. Built to `dist/static/` with the sprites of `assets/sprites/` and
 *     a fallback to `index.html` for the client-side routes.
 */
import { cpSync, existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin, type ProxyOptions } from 'vite';

const SERVER = `http://127.0.0.1:${process.env.SERVER_PORT ?? 3001}`;
const SPRITES_DIR = fileURLToPath(new URL('../../assets/sprites/', import.meta.url));
const STATIC_OUT = fileURLToPath(new URL('./dist/static/', import.meta.url));

/** Copies the sprites next to the static web and adds the routing fallback of static hosts. */
function staticExtras(): Plugin {
  return {
    name: 'colleja-static-extras',
    apply: 'build',
    closeBundle() {
      if (existsSync(SPRITES_DIR)) cpSync(SPRITES_DIR, `${STATIC_OUT}sprites`, { recursive: true });
      else console.warn('[static] Sin sprites (npm run data:sprites): la web enseñará texto.');
      // Cloudflare Pages (and Netlify): every client-side route gets the app shell.
      writeFileSync(`${STATIC_OUT}_redirects`, '/* /index.html 200\n');
    },
  };
}

export default defineConfig(({ mode }) => {
  const isStatic = mode === 'static';
  // The static web needs no server (and `vite preview` reuses this proxy).
  const proxy: Record<string, string | ProxyOptions> = isStatic
    ? {}
    : { '/api': SERVER, '/sprites': SERVER, '/ws': { target: SERVER, ws: true } };
  return {
    plugins: [react(), tailwindcss(), ...(isStatic ? [staticExtras()] : [])],
    define: isStatic ? { 'import.meta.env.VITE_BACKEND': JSON.stringify('browser') } : {},
    server: {
      host: '127.0.0.1',
      port: Number(process.env.WEB_PORT ?? 5173),
      strictPort: true,
      proxy,
    },
    // Workspace packages are TypeScript sources: let Vite transform them like app code.
    optimizeDeps: {
      exclude: [
        '@colleja/bot',
        '@colleja/core',
        '@colleja/data',
        '@colleja/engine',
        '@colleja/narration',
        '@colleja/protocol',
        '@colleja/service',
        '@colleja/showdown',
        '@colleja/teamgen',
      ],
    },
    worker: { format: 'es' },
    build: {
      outDir: isStatic ? STATIC_OUT : 'dist',
      emptyOutDir: true,
      chunkSizeWarningLimit: isStatic ? 8000 : 2000,
    },
  };
});
