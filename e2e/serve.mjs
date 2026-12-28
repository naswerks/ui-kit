#!/usr/bin/env node
/**
 * A static server for a built app folder: a file as it is, a page rendered at build time from its own `index.html`, and any
 * other path the app's shell (`index.csr.html` when the build wrote one, else `index.html`), as a host's server serves an
 * Angular app.
 *
 *   node e2e/serve.mjs <folder> <port>
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const isFile = (path) => existsSync(path) && statSync(path).isFile();

/** Starts serving `folder` on `port`; resolves with the server once it listens. */
export function serve(folder, port) {
  const root = resolve(folder);
  const shell = isFile(join(root, 'index.csr.html')) ? join(root, 'index.csr.html') : join(root, 'index.html');
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const wanted = normalize(join(root, path));
    if (wanted !== root && !wanted.startsWith(root + sep)) {
      response.writeHead(403).end();
      return;
    }
    const file = isFile(wanted) ? wanted : isFile(join(wanted, 'index.html')) ? join(wanted, 'index.html') : extname(path) ? null : shell;
    if (!file) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(readFileSync(file));
  });
  return new Promise((done, failed) => {
    server.once('error', failed);
    server.listen(port, '127.0.0.1', () => done(server));
  });
}

if (import.meta.url.endsWith(process.argv[1]?.split(sep).join('/').split('/').pop() ?? '')) {
  const [folder, port] = process.argv.slice(2);
  if (!folder || !port || !existsSync(folder)) {
    console.error(`serve: no built folder at ${folder}`);
    process.exit(1);
  }
  await serve(folder, Number(port));
  console.log(`serving ${folder} on http://127.0.0.1:${port}`);
}
