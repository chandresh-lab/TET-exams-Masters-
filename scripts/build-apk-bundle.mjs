import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'fs';
import path from 'path';

const rootDir = path.resolve(import.meta.dirname, '..');
const outDir = path.join(rootDir, 'dist-apk');
const apkAssetsDir = path.join(outDir, 'apk-assets');

async function main() {
  if (fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
  }

  console.log('Building standalone offline/mobile bundle for Android APK WebView...');
  await build({
    configFile: false,
    mode: 'production',
    root: rootDir,
    base: './',
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.NODE_ENV': '"production"',
      'import.meta.url': '"file:///android_asset/app.js"',
      'import.meta.env': JSON.stringify({
        MODE: 'production',
        PROD: true,
        DEV: false,
        SSR: false,
        BASE_URL: './',
      }),
    },
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    build: {
      outDir: 'dist-apk',
      emptyOutDir: true,
      assetsInlineLimit: 100000000,
      cssCodeSplit: false,
      minify: 'esbuild',
      rollupOptions: {
        output: {
          format: 'iife',
          inlineDynamicImports: true,
          entryFileNames: 'assets/app.js',
          assetFileNames: 'assets/[name][extname]',
        },
      },
    },
  });

  // Assemble clean Android assets directory (separate files avoid HTML5 inline <script> & $-replace corruption)
  fs.mkdirSync(apkAssetsDir, { recursive: true });

  const indexHtmlPath = path.join(outDir, 'index.html');
  const assetsDir = path.join(outDir, 'assets');
  const rawHtml = fs.readFileSync(indexHtmlPath, 'utf-8');

  let cssContent = '';
  let jsContent = '';
  for (const file of fs.readdirSync(assetsDir)) {
    const full = path.join(assetsDir, file);
    if (file.endsWith('.css')) {
      cssContent += fs.readFileSync(full, 'utf-8') + '\n';
    } else if (file.endsWith('.js')) {
      jsContent += fs.readFileSync(full, 'utf-8') + '\n';
    }
  }

  fs.writeFileSync(path.join(apkAssetsDir, 'style.css'), cssContent, 'utf-8');
  fs.writeFileSync(path.join(apkAssetsDir, 'app.js'), jsContent, 'utf-8');

  // Copy local icons referenced by HTML so WebView never hits missing ./ file errors
  for (const assetName of ['pwa-192x192.png', 'pwa-512x512.png', 'apple-touch-icon.png', 'icon-192.svg']) {
    const srcAsset = path.join(rootDir, 'public', assetName);
    if (fs.existsSync(srcAsset)) {
      fs.copyFileSync(srcAsset, path.join(apkAssetsDir, assetName));
    }
  }

  // Strip module/preload/manifest/external-font-blocking tags cleanly using function replacer (no $-escaping issues)
  let cleanHtml = rawHtml
    .replace(/<script[^>]+type="module"[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<link[^>]+rel="stylesheet"[^>]*>/gi, '')
    .replace(/<link[^>]+rel="modulepreload"[^>]*>/gi, '')
    .replace(/<link[^>]+rel="manifest"[^>]*>/gi, '')
    .replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/gi, '');

  const headCloseIdx = cleanHtml.lastIndexOf('</head>');
  if (headCloseIdx === -1) {
    throw new Error('Could not locate </head> in dist-apk/index.html');
  }
  const headInjection =
    '  <link rel="stylesheet" href="./style.css" />\n' +
    '  <style>html,body{margin:0;padding:0;background:#0A1628;color:#fff;font-family:sans-serif;}</style>\n  ';
  cleanHtml =
    cleanHtml.slice(0, headCloseIdx) +
    headInjection +
    cleanHtml.slice(headCloseIdx);

  // Add subtle dark-navy boot indicator inside #root (replaced by React immediately on mount)
  const emptyRootMarker = '<div id="root"></div>';
  const rootSplash =
    '<div id="root"><div style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0A1628;color:#FFD400;font-weight:800;font-size:20px;letter-spacing:0.5px;">TET MASTER</div></div>';
  const rootIdx = cleanHtml.indexOf(emptyRootMarker);
  if (rootIdx !== -1) {
    cleanHtml =
      cleanHtml.slice(0, rootIdx) +
      rootSplash +
      cleanHtml.slice(rootIdx + emptyRootMarker.length);
  }

  const bodyCloseIdx = cleanHtml.lastIndexOf('</body>');
  if (bodyCloseIdx === -1) {
    throw new Error('Could not locate </body> in dist-apk/index.html');
  }
  cleanHtml =
    cleanHtml.slice(0, bodyCloseIdx) +
    '  <script defer src="./app.js"></script>\n  ' +
    cleanHtml.slice(bodyCloseIdx);

  const finalHtmlPath = path.join(apkAssetsDir, 'index.html');
  fs.writeFileSync(finalHtmlPath, cleanHtml, 'utf-8');

  console.log(
    `Built clean Android assets in ${apkAssetsDir}: index.html (${(Buffer.byteLength(cleanHtml) / 1024).toFixed(1)} KB), ` +
    `style.css (${(Buffer.byteLength(cssContent) / 1024).toFixed(1)} KB), ` +
    `app.js (${(Buffer.byteLength(jsContent) / 1024).toFixed(1)} KB)`
  );
}

main().catch((err) => {
  console.error('APK bundle build failed:', err);
  process.exit(1);
});
