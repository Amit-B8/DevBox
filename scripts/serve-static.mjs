import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const outDir = path.join(rootDir, 'out');
const port = Number(process.env.PORT ?? 4173);
const host = '127.0.0.1';

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff2': 'font/woff2',
};

function isInsideOutDir(candidate) {
  const relative = path.relative(outDir, candidate);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function isFile(candidate) {
  try {
    return fs.statSync(candidate).isFile();
  } catch {
    return false;
  }
}

function resolveFile(requestPath) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(requestPath);
  } catch {
    return { errorStatus: 400 };
  }

  if (decodedPath.includes('\0')) {
    return { errorStatus: 400 };
  }

  const normalized = path.normalize(decodedPath).replace(/^[/\\]+/, '');
  const candidate = path.resolve(outDir, normalized);
  if (!isInsideOutDir(candidate)) {
    return { errorStatus: 403 };
  }

  if (isFile(candidate)) return { filePath: candidate };

  const indexCandidate = path.join(candidate, 'index.html');
  if (isFile(indexCandidate)) return { filePath: indexCandidate };

  const htmlCandidate = `${candidate}.html`;
  if (isFile(htmlCandidate)) return { filePath: htmlCandidate };

  return { errorStatus: 404 };
}

function sendFile(res, filePath, statusCode, method) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[ext] ?? 'application/octet-stream';

  if (method === 'HEAD') {
    res.writeHead(statusCode, { 'Content-Type': contentType });
    res.end();
    return;
  }

  const stream = fs.createReadStream(filePath);
  let headersSent = false;

  stream.on('open', () => {
    headersSent = true;
    res.writeHead(statusCode, { 'Content-Type': contentType });
    stream.pipe(res);
  });

  stream.on('error', () => {
    if (!headersSent && !res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal server error');
    } else {
      res.destroy();
    }
  });

  res.on('close', () => {
    if (!stream.destroyed) stream.destroy();
  });
}

const server = http.createServer((req, res) => {
  const method = req.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method not allowed');
    return;
  }

  let url;
  try {
    url = new URL(req.url ?? '/', `http://${host}:${port}`);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad request');
    return;
  }

  const resolved = resolveFile(url.pathname);
  if (resolved.errorStatus) {
    if (resolved.errorStatus === 404) {
      const notFoundPath = path.join(outDir, '404.html');
      if (isFile(notFoundPath)) {
        sendFile(res, notFoundPath, 404, method);
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    res.writeHead(resolved.errorStatus, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(resolved.errorStatus === 400 ? 'Bad request' : 'Forbidden');
    return;
  }

  sendFile(res, resolved.filePath, 200, method);
});

server.listen(port, host, () => {
  console.log(`Serving static export at http://${host}:${port}`);
});
