/* =========================================================
   Tujhi Saath — Vercel Serverless API Entry Point (/api/*)
   Backed by Upstash Redis / Vercel KV REST API.
   ========================================================= */
'use strict';

const { createInitialDb, migrateDb, handleApiRequest, sendJson } = require('./_lib/app-handler');
const { hasCloudKvConfig, createUpstashStore } = require('./_lib/kv-store');

let cachedStore = null;
function getStore() {
  if (!hasCloudKvConfig()) return null;
  if (!cachedStore) {
    cachedStore = createUpstashStore({ createInitialDb, migrateDb });
  }
  return cachedStore;
}

module.exports = async (req, res) => {
  try {
    const store = getStore();
    await handleApiRequest(req, res, store);
  } catch (err) {
    console.error('Vercel API Error:', err);
    sendJson(res, 500, {
      ok: false,
      error: err.message === 'PAYLOAD_TOO_LARGE' ? 'Uploaded file is too large.' : (err.message || 'Internal server error.')
    });
  }
};
