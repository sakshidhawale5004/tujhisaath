/* =========================================================
   Tujhi Saath — Full-Stack Node.js Server (Local & Self-Hosted)
   Zero external dependencies (Node.js built-ins only).
   Delegates all /api/* routes to api/_lib/app-handler.js.
   ========================================================= */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const { createInitialDb, migrateDb, handleApiRequest, sendJson } = require('./api/_lib/app-handler');
const { MIME_TYPES, hasCloudKvConfig, createUpstashStore, createFileStore } = require('./api/_lib/kv-store');

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const SECRET_PATH = path.join(DATA_DIR, '.secret');

const store = hasCloudKvConfig()
  ? createUpstashStore({ createInitialDb, migrateDb })
  : createFileStore({
      dataDir: DATA_DIR,
      uploadDir: UPLOAD_DIR,
      dbPath: DB_PATH,
      secretPath: SECRET_PATH,
      createInitialDb,
      migrateDb
    });

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);

  try {
    if (pathname.startsWith('/api/')) {
      return await handleApiRequest(req, res, store);
    }

    // ---- STATIC FILE SERVING ----
    let relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    if (
      relPath.startsWith('data') ||
      relPath.startsWith('api') ||
      relPath.startsWith('.') ||
      relPath === 'server.js' ||
      relPath === 'package.json' ||
      relPath === 'vercel.json'
    ) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    const resolved = path.resolve(ROOT_DIR, relPath);
    if (!resolved.startsWith(ROOT_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    let filePath = resolved;
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('404 Not Found');
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff'
    });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error(err);
    sendJson(res, 500, {
      ok: false,
      error: err.message === 'PAYLOAD_TOO_LARGE' ? 'Uploaded file is too large.' : 'Internal server error.'
    });
  }
});

if (require.main === module) {
  server.listen(PORT, async () => {
    try {
      await store.loadDb();
    } catch (e) {
      console.error('Initial DB load failed:', e);
    }
    console.log(`Tujhi Saath server running at http://localhost:${PORT} (${store.type} store)`);
  });
}

module.exports = { server, store };
