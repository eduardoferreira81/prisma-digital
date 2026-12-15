'use strict';

const path = require('node:path');
const { readFile } = require('node:fs/promises');
const HOME = 'prisma://changeorder/';
const ASSETS = Object.freeze({
  'index.html': 'text/html; charset=UTF-8',
  'theme.css': 'text/css; charset=UTF-8',
  'directory.css': 'text/css; charset=UTF-8',
  'orders.css': 'text/css; charset=UTF-8',
  'report.css': 'text/css; charset=UTF-8',
  'theme-preference.js': 'text/javascript; charset=UTF-8',
  'app.mjs': 'text/javascript; charset=UTF-8',
  'manifest.webmanifest': 'application/manifest+json',
  'assets/prisma-digital.png': 'image/png',
  'assets/icon-192.png': 'image/png',
  'assets/icon-512.png': 'image/png',
  'lib/domain.mjs': 'text/javascript; charset=UTF-8',
  'lib/storage.mjs': 'text/javascript; charset=UTF-8',
  'lib/orders.mjs': 'text/javascript; charset=UTF-8',
  'lib/directory.mjs': 'text/javascript; charset=UTF-8',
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
    return url.protocol === 'prisma:' && url.hostname === 'changeorder' && !url.port && !url.username && !url.password;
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
      return new Response('The app bundle is incomplete. Reinstall Prisma ChangeOrder.', { status: 500, headers: HEADERS });
    }
  };
}

module.exports = { HOME, isAppUrl, isAppDocument, isDownloadUrl, makeBundleHandler };
