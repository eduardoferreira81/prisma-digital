'use strict';

const path = require('node:path');
const { readFile } = require('node:fs/promises');
const HOME = 'prisma-billable://app/';
const ASSETS = Object.freeze({
  'index.html': 'text/html; charset=UTF-8',
  'style.css': 'text/css; charset=UTF-8',
  'excellence.css': 'text/css; charset=UTF-8',
  'calendar.css': 'text/css; charset=UTF-8',
  'print.css': 'text/css; charset=UTF-8',
  'lib/demo.mjs': 'text/javascript; charset=UTF-8',
  'lib/calendar.mjs': 'text/javascript; charset=UTF-8',
  'lib/periods.mjs': 'text/javascript; charset=UTF-8',
  'lib/analytics.mjs': 'text/javascript; charset=UTF-8',
  'report.css': 'text/css; charset=UTF-8',
  'theme.js': 'text/javascript; charset=UTF-8',
  'app.mjs': 'text/javascript; charset=UTF-8',
  'manifest.webmanifest': 'application/manifest+json',
  'assets/prisma-digital.png': 'image/png',
  'assets/prisma-app-icon.png': 'image/png',
  'assets/icon-192.png': 'image/png',
  'assets/icon-512.png': 'image/png',
  'lib/time.mjs': 'text/javascript; charset=UTF-8',
  'lib/finance.mjs': 'text/javascript; charset=UTF-8',
  'lib/storage.mjs': 'text/javascript; charset=UTF-8',
  'lib/backup-crypto.mjs': 'text/javascript; charset=UTF-8',
  'lib/workspace.mjs': 'text/javascript; charset=UTF-8',
  'lib/import-clockify.mjs': 'text/javascript; charset=UTF-8',
  'lib/imports.mjs': 'text/javascript; charset=UTF-8',
  'lib/reports.mjs': 'text/javascript; charset=UTF-8'
});
const HEADERS = Object.freeze({
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; script-src 'self'; style-src 'self'; object-src 'none'; worker-src 'none'; frame-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'; connect-src 'none'"
});

function isAppUrl(input) {
  try {
    const url = new URL(input);
    // Do not rely on WHATWG URL.origin: Node reports null for custom schemes.
    return url.protocol === 'prisma-billable:' && url.hostname === 'app' && !url.port && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isAppDocument(input) {
  if (!isAppUrl(input)) return false;
  return ['/', '/index.html'].includes(new URL(input).pathname);
}

function isDownloadUrl(input) {
  return typeof input === 'string' && input.startsWith('blob:') && isAppUrl(input.slice(5));
}

function makeBundleHandler(root) {
  return async (request) => {
    if (!isAppUrl(request.url)) return new Response('Not found', { status: 404, headers: HEADERS });
    if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405, headers: { ...HEADERS, Allow: 'GET, HEAD' } });
    const parsed = new URL(request.url);
    const key = parsed.pathname === '/' ? 'index.html' : parsed.pathname.slice(1);
    if (!Object.hasOwn(ASSETS, key)) return new Response('Not found', { status: 404, headers: HEADERS });
    try {
      const data = await readFile(path.join(root, key));
      return new Response(request.method === 'HEAD' ? null : data, { headers: { ...HEADERS, 'Content-Type': ASSETS[key], 'Content-Length': String(data.length) } });
    } catch {
      return new Response('The app bundle is incomplete. Reinstall Prisma Billable.', { status: 500, headers: HEADERS });
    }
  };
}

module.exports = { ASSETS, HOME, isAppUrl, isAppDocument, isDownloadUrl, makeBundleHandler };
