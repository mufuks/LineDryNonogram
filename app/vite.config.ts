import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const PORTFOLIO_SRC_DIR = path.resolve(__dirname, '../portfolio');
const APP_PKG = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8')) as {
  version: string;
};

const CONTENT_TYPE_BY_EXT: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

interface BuildManifestShape {
  totalPieces: number;
  paletteFile: string;
  pieces: Array<{ id: string; file: string; checksum: string }>;
  secrets?: Array<{ id: string; file: string; checksum: string }>;
}

function listFilesRecursive(dir: string, baseDir: string = dir): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(full, baseDir));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      results.push(rel);
    }
  }
  return results.sort();
}

function loadRequiredPortfolioFiles(): string[] {
  const manifestPath = path.join(PORTFOLIO_SRC_DIR, 'manifest.json');
  const palettePath = path.join(PORTFOLIO_SRC_DIR, 'palette.json');
  if (!fs.existsSync(manifestPath) || !fs.existsSync(palettePath)) {
    throw new Error(`Missing Phase 1 portfolio files in ${PORTFOLIO_SRC_DIR}`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as BuildManifestShape;
  if (!Array.isArray(manifest.pieces) || manifest.pieces.length !== manifest.totalPieces) {
    throw new Error(
      `Portfolio manifest mismatch: expected ${manifest.totalPieces} pieces, found ${manifest.pieces?.length ?? 0}`,
    );
  }

  return [
    'manifest.json',
    manifest.paletteFile,
    ...manifest.pieces.map((p) => p.file),
    ...(manifest.secrets ?? []).map((s) => s.file),
  ];
}

function portfolioAssetsPlugin(): Plugin {
  let outDir = path.resolve(__dirname, 'dist');
  let isProdBuild = false;

  return {
    name: 'line-dry-portfolio-assets',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      isProdBuild = config.command === 'build' && !process.env.VITEST;
    },
    configureServer(server) {
      server.middlewares.use('/portfolio', (req, res, next) => {
        const rawUrl = (req.url ?? '/').split('?')[0] ?? '/';
        let decoded: string;
        try {
          decoded = decodeURIComponent(rawUrl);
        } catch {
          res.statusCode = 400;
          res.end('Bad Request');
          return;
        }
        if (decoded.includes('\0') || decoded.includes('\\')) {
          res.statusCode = 403;
          res.end('Forbidden');
          return;
        }
        const cleaned = path.posix.normalize(decoded).replace(/^\/+/, '');
        const target = path.resolve(PORTFOLIO_SRC_DIR, cleaned);
        const rel = path.relative(PORTFOLIO_SRC_DIR, target);
        if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
          res.statusCode = 403;
          res.end('Forbidden');
          return;
        }
        if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
          next();
          return;
        }
        const ext = path.extname(target).toLowerCase();
        const contentType = CONTENT_TYPE_BY_EXT[ext] ?? 'application/octet-stream';
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'no-cache');
        fs.createReadStream(target).pipe(res);
      });
    },
    closeBundle() {
      if (!isProdBuild) return;

      const requiredFiles = loadRequiredPortfolioFiles();
      const destPortfolio = path.join(outDir, 'portfolio');
      fs.rmSync(destPortfolio, { recursive: true, force: true });
      fs.mkdirSync(destPortfolio, { recursive: true });

      for (const rel of requiredFiles) {
        const srcFile = path.join(PORTFOLIO_SRC_DIR, rel);
        if (!fs.existsSync(srcFile)) {
          throw new Error(`Portfolio file referenced in manifest is missing: ${srcFile}`);
        }
        const destFile = path.join(destPortfolio, rel);
        fs.mkdirSync(path.dirname(destFile), { recursive: true });
        fs.copyFileSync(srcFile, destFile);
      }
    },
  };
}

function offlineSwPlugin(): Plugin {
  let outDir = path.resolve(__dirname, 'dist');
  let isProdBuild = false;
  let isCapacitorMode = false;

  return {
    name: 'line-dry-offline-sw',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      isProdBuild = config.command === 'build' && !process.env.VITEST;
      isCapacitorMode = config.mode === 'capacitor';
    },
    closeBundle() {
      if (!isProdBuild || isCapacitorMode) return;

      const requiredFiles = loadRequiredPortfolioFiles();
      const allFiles = listFilesRecursive(outDir).filter((rel) => rel !== 'sw.js');
      const copiedPortfolioFiles = allFiles.filter((rel) => rel.startsWith('portfolio/'));
      if (copiedPortfolioFiles.length < requiredFiles.length) {
        throw new Error(
          `Expected at least ${requiredFiles.length} portfolio files in dist/, found ${copiedPortfolioFiles.length}`,
        );
      }

      const precacheUrls = ['./', ...allFiles.map((rel) => `./${rel}`)];
      const hash = crypto.createHash('sha256');
      for (const rel of allFiles) {
        hash.update(rel);
        hash.update(fs.readFileSync(path.join(outDir, rel)));
      }
      const cacheName = `line-dry-cache-${hash.digest('hex').slice(0, 12)}`;

      const swSource = `/* Auto-generated offline precache Service Worker for Line Dry: Nonogram (Web/PWA only) */
const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('line-dry-cache-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
        }
        return response;
      }).catch(() =>
        request.mode === 'navigate'
          ? caches.match('./index.html').then((r) => r ?? Response.error())
          : Response.error()
      );
    })
  );
});
`;
      fs.writeFileSync(path.join(outDir, 'sw.js'), swSource, 'utf-8');
    },
  };
}

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(APP_PKG.version),
  },
  plugins: [portfolioAssetsPlugin(), offlineSwPlugin()],
  server: {
    port: 5173,
    host: true,
  },
  test: {
    environment: 'node',
    include: ['src/tests/**/*.test.ts'],
  },
});
