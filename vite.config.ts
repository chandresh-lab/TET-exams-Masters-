import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { buildRobotsTxt, buildSitemapXml, DEFAULT_APP_ORIGIN } from './src/config/sitemapRoutes.ts';

function seoCrawlAssetsPlugin(): Plugin {
  const resolveOrigin = () =>
    process.env.APP_URL || process.env.VITE_APP_URL || DEFAULT_APP_ORIGIN;

  const serveSeoAssetMiddleware = (req: any, res: any, next: any) => {
    const reqPath = req.url?.split('?')[0] || '';
    if (reqPath === '/sitemap.xml') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.end(buildSitemapXml(resolveOrigin()));
      return;
    }
    if (reqPath === '/robots.txt') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.end(buildRobotsTxt(resolveOrigin()));
      return;
    }
    next();
  };

  return {
    name: 'tet-master-seo-crawl-assets',
    configureServer(server) {
      server.middlewares.use(serveSeoAssetMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveSeoAssetMiddleware);
    },
    generateBundle() {
      const origin = resolveOrigin();
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: buildSitemapXml(origin),
      });
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: buildRobotsTxt(origin),
      });
    },
  };
}

function androidDownloadHeadersPlugin(): Plugin {
  const applyHeaders = (req: any, res: any, next: any) => {
    const url = req.url?.split('?')[0] || '';
    if (url.endsWith('.apk')) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${path.basename(url)}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Access-Control-Allow-Origin', '*');
    } else if (url.endsWith('.aab')) {
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${path.basename(url)}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    next();
  };

  return {
    name: 'android-download-headers',
    configureServer(server) {
      server.middlewares.use(applyHeaders);
    },
    configurePreviewServer(server) {
      server.middlewares.use(applyHeaders);
    },
  };
}

function disableHmrClientConnectPlugin(): Plugin {
  let hmrDisabled = false;
  return {
    name: 'disable-hmr-client-connect',
    apply: 'serve',
    enforce: 'post',
    configResolved(config) {
      hmrDisabled = config.server.hmr === false;
    },
    transform(code, id) {
      if (!hmrDisabled) return null;
      const normalizedId = id.replace(/\\/g, '/');
      if (!normalizedId.includes('vite/dist/client/client')) return null;
      if (!code.includes('transport.connect(createHMRHandler(handleMessage));')) return null;
      return {
        code: code
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return null;'
          )
          .replace(
            'this.transport.send(payload).catch((err) => {',
            'return; this.transport.send(payload).catch((err) => {'
          )
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR disabled: skipped transport.connect(createHMRHandler(handleMessage)); */'
          )
          .replace(
            'setupForwardConsoleHandler(transport, forwardConsole);',
            '/* HMR disabled: skipped setupForwardConsoleHandler(transport, forwardConsole); */'
          ),
        map: null,
      };
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      seoCrawlAssetsPlugin(),
      androidDownloadHeadersPlugin(),
      disableHmrClientConnectPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'manifest.json',
          'apple-touch-icon.png',
          'icon-192.svg',
          'icon-512.svg',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: false,
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/downloads/**', '**/firebase-messaging-sw.js', '**/api/**', '**/.well-known/**'],
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/downloads\//,
            /^\/firebase-messaging-sw\.js$/,
            /^\/\.well-known\//,
            /^\/sitemap\.xml$/,
            /^\/robots\.txt$/,
          ],
          maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname === '/api/question-bank.json',
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'tet-question-bank-sw-cache',
                expiration: {
                  maxEntries: 5,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 700,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react-vendor',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 30,
              },
              {
                name: 'firebase-firestore',
                test: /node_modules[\\/]@?firebase[\\/]firestore/,
                priority: 25,
              },
              {
                name: 'firebase-auth',
                test: /node_modules[\\/]@?firebase[\\/]auth/,
                priority: 25,
              },
              {
                name: 'firebase-core',
                test: /node_modules[\\/]@?firebase[\\/]/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
    server: {
      hmr: false,
      watch: null,
    },
  };
});
