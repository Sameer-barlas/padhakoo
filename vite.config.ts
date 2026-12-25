import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const pkg = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf-8')) as {
  version: string;
};
const buildTimestamp = new Date().toISOString();
const buildId = `${pkg.version}-${buildTimestamp.replace(/[-:.TZ]/g, '').slice(0, 14)}`;

/**
 * Stamps every production build with a unique buildId across:
 * 1) client/dist/version.json (polled by open/installed PWAs to detect updates immediately)
 * 2) client/dist/sw.js (forces browser to install the new Service Worker on every deploy)
 */
function padhakooAutoUpdatePlugin(): Plugin {
  return {
    name: 'padhakoo-auto-update',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(import.meta.dirname, 'client/dist');
      if (!fs.existsSync(distDir)) return;

      const versionPayload = {
        version: pkg.version,
        buildId,
        builtAt: buildTimestamp,
      };
      fs.writeFileSync(
        path.join(distDir, 'version.json'),
        JSON.stringify(versionPayload, null, 2),
        'utf-8'
      );

      const swPath = path.join(distDir, 'sw.js');
      if (fs.existsSync(swPath)) {
        const swContent = fs.readFileSync(swPath, 'utf-8');
        const stamped = swContent.replaceAll('__PADHAKOO_CACHE_VERSION__', `padhakoo-${buildId}`);
        fs.writeFileSync(swPath, stamped, 'utf-8');
      }
    },
  };
}

export default defineConfig({
  root: path.resolve(import.meta.dirname, 'client'),
  publicDir: path.resolve(import.meta.dirname, 'client/public'),
  plugins: [react(), tailwindcss(), padhakooAutoUpdatePlugin()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_BUILD_ID__: JSON.stringify(buildId),
    __APP_BUILT_AT__: JSON.stringify(buildTimestamp),
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-dom/client', 'lucide-react', 'react-router-dom', 'recharts'],
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': path.resolve(import.meta.dirname, 'client/src'),
      '@shared': path.resolve(import.meta.dirname, 'shared'),
    },
  },
  build: {
    outDir: path.resolve(import.meta.dirname, 'client/dist'),
    emptyOutDir: true,
  },
  server: {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
});
