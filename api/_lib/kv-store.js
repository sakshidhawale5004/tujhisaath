/* =========================================================
   Tujhi Saath — Unified Storage Adapters
   Supports:
   1. Upstash Redis / Vercel KV REST API (Production on Vercel)
   2. Local Filesystem (data/db.json + data/uploads/)
   ========================================================= */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf'
};

function getCloudKvCredentials() {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  if (!url || !token) return null;
  return { url, token };
}

function hasCloudKvConfig() {
  return Boolean(getCloudKvCredentials());
}

function createUpstashStore({ createInitialDb, migrateDb }) {
  const creds = getCloudKvCredentials();
  if (!creds) throw new Error('Upstash Redis / Vercel KV credentials are not configured.');

  const DB_KEY = 'ts:db:v1';
  const UPLOAD_PREFIX = 'ts:upload:';
  const OTP_PREFIX = 'ts:otp:';

  async function redisCommand(args) {
    const res = await fetch(creds.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${creds.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(args)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(data.error || `Upstash KV HTTP ${res.status}`);
    }
    return data.result;
  }

  function getSessionSecret() {
    if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) {
      return process.env.SESSION_SECRET.trim();
    }
    return crypto.createHmac('sha256', creds.token).update('tujhi_saath_session_secret_v1').digest('hex');
  }

  async function loadDb() {
    const raw = await redisCommand(['GET', DB_KEY]);
    if (!raw) {
      const db = createInitialDb();
      migrateDb(db);
      await saveDb(db);
      return db;
    }
    const db = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (migrateDb(db)) {
      await saveDb(db);
    }
    return db;
  }

  async function saveDb(db) {
    await redisCommand(['SET', DB_KEY, JSON.stringify(db)]);
  }

  async function saveUpload(fname, mime, buf) {
    const payload = JSON.stringify({ mime, b64: buf.toString('base64') });
    await redisCommand(['SET', `${UPLOAD_PREFIX}${fname}`, payload]);
    return `/api/uploads/${fname}`;
  }

  async function getUpload(fname) {
    const raw = await redisCommand(['GET', `${UPLOAD_PREFIX}${fname}`]);
    if (!raw) return null;
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || !parsed.b64) return null;
    return {
      mime: parsed.mime || 'application/octet-stream',
      buffer: Buffer.from(parsed.b64, 'base64')
    };
  }

  async function setOtpChallenge(cid, entry, ttlSeconds = 300) {
    await redisCommand(['SET', `${OTP_PREFIX}${cid}`, JSON.stringify(entry), 'EX', String(ttlSeconds)]);
  }

  async function getOtpChallenge(cid) {
    const raw = await redisCommand(['GET', `${OTP_PREFIX}${cid}`]);
    if (!raw) return null;
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  }

  async function deleteOtpChallenge(cid) {
    await redisCommand(['DEL', `${OTP_PREFIX}${cid}`]);
  }

  return {
    type: 'upstash-kv',
    cloudConfigured: true,
    getSessionSecret,
    loadDb,
    saveDb,
    saveUpload,
    getUpload,
    setOtpChallenge,
    getOtpChallenge,
    deleteOtpChallenge
  };
}

function createFileStore({ dataDir, uploadDir, dbPath, secretPath, createInitialDb, migrateDb }) {
  fs.mkdirSync(uploadDir, { recursive: true });
  const otpChallenges = new Map();

  function pruneOtp() {
    const now = Date.now();
    for (const [cid, entry] of otpChallenges.entries()) {
      if (!entry || entry.exp < now || entry.attemptsLeft <= 0) {
        otpChallenges.delete(cid);
      }
    }
  }

  function getSessionSecret() {
    if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) {
      return process.env.SESSION_SECRET.trim();
    }
    if (fs.existsSync(secretPath)) {
      return fs.readFileSync(secretPath, 'utf8').trim();
    }
    fs.mkdirSync(dataDir, { recursive: true });
    const secret = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretPath, secret, { mode: 0o600 });
    return secret;
  }

  async function loadDb() {
    if (!fs.existsSync(dbPath)) {
      const db = createInitialDb();
      migrateDb(db);
      fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
      return db;
    }
    const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    if (migrateDb(db)) {
      await saveDb(db);
    }
    return db;
  }

  async function saveDb(db) {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
  }

  async function saveUpload(fname, mime, buf) {
    fs.mkdirSync(uploadDir, { recursive: true });
    fs.writeFileSync(path.join(uploadDir, fname), buf);
    return `/api/uploads/${fname}`;
  }

  async function getUpload(fname) {
    const safeName = path.basename(fname);
    const fpath = path.join(uploadDir, safeName);
    if (!fs.existsSync(fpath)) return null;
    const ext = path.extname(safeName).toLowerCase();
    return {
      mime: MIME_TYPES[ext] || 'application/octet-stream',
      buffer: fs.readFileSync(fpath)
    };
  }

  async function setOtpChallenge(cid, entry) {
    pruneOtp();
    otpChallenges.set(cid, entry);
  }

  async function getOtpChallenge(cid) {
    pruneOtp();
    return otpChallenges.get(cid) || null;
  }

  async function deleteOtpChallenge(cid) {
    otpChallenges.delete(cid);
  }

  return {
    type: 'file',
    cloudConfigured: false,
    getSessionSecret,
    loadDb,
    saveDb,
    saveUpload,
    getUpload,
    setOtpChallenge,
    getOtpChallenge,
    deleteOtpChallenge
  };
}

module.exports = {
  MIME_TYPES,
  hasCloudKvConfig,
  createUpstashStore,
  createFileStore
};
