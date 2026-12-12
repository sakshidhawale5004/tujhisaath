/* =========================================================
   Tujhi Saath — Full-Stack Node.js Server
   Zero external dependencies (Node.js built-ins only).
   Features:
   - Scrypt password hashing with per-user random salt
   - HMAC-SHA256 signed HttpOnly session cookies
   - Role-based access control (Member vs Super Admin)
   - Matrimonial Profile CRUD, Photos & ID Verification storage
   - Inquiries, Partnerships & Site Settings management
   ========================================================= */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const SECRET_PATH = path.join(DATA_DIR, '.secret');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function getSecret() {
  if (fs.existsSync(SECRET_PATH)) {
    return fs.readFileSync(SECRET_PATH, 'utf8').trim();
  }
  const secret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SECRET_PATH, secret, { mode: 0o600 });
  return secret;
}
const SESSION_SECRET = getSecret();

function hashPassword(password, salt) {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), s, 64).toString('hex');
  return `${s}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, origHash] = stored.split(':');
  const cand = crypto.scryptSync(String(password), salt, 64);
  const orig = Buffer.from(origHash, 'hex');
  if (cand.length !== orig.length) return false;
  return crypto.timingSafeEqual(cand, orig);
}

function calcCompletion(p) {
  const keys = [
    'created_by', 'full_name', 'dob', 'height', 'marital_status', 'mother_tongue',
    'diet', 'city', 'state', 'country', 'about', 'religion', 'caste',
    'education', 'degree', 'occupation', 'company', 'income', 'work_location',
    'father_name', 'mother_name', 'family_type', 'native_place', 'profile_photo', 'id_type'
  ];
  let filled = 0;
  for (const k of keys) {
    const v = p[k];
    if (Array.isArray(v) ? v.length > 0 : String(v || '').trim().length > 0) filled++;
  }
  return Math.min(100, Math.round((filled / keys.length) * 100));
}

function calcAge(dob) {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
}

function createInitialDb() {
  const now = new Date().toISOString();
  const sampleUsers = [
    {
      id: 'usr_admin_1',
      username: 'superadmin',
      email: 'admin@tujhisaath.com',
      mobile: '9823045120',
      role: 'super_admin',
      status: 'active',
      verificationStatus: 'verified',
      membershipPlan: 'Concierge',
      passwordHash: hashPassword('Admin@Tujhi2026'),
      createdAt: now,
      updatedAt: now,
      profile: {
        profile_for: 'admin',
        created_by: 'System',
        full_name: 'Tujhi Saath Administrator',
        city: 'Mumbai',
        state: 'Maharashtra',
        country: 'India',
        profile_photo: 'assets/logo.png',
        completionPct: 100
      }
    }
  ];

  for (const u of sampleUsers) {
    if (u.role === 'user') u.profile.completionPct = calcCompletion(u.profile);
  }

  return {
    users: sampleUsers,
    interests: [],
    messages: [],
    membershipRequests: [],
    inquiries: [
      {
        id: 'inq_1',
        name: 'Shubhangi Kulkarni',
        phone: '+91 98231 55410',
        email: 'shubhangi.k@example.com',
        subject: 'Assisted Plan Guidance',
        message: 'Looking for assisted matchmaking options for my daughter based in Pune.',
        status: 'new',
        adminNotes: '',
        emailNotificationQueued: true,
        createdAt: '2026-12-06T08:45:00.000Z'
      },
      {
        id: 'inq_2',
        name: 'Prashant Sawant',
        phone: '+91 97650 11892',
        email: 'prashant.s@example.com',
        subject: 'Document Verification Query',
        message: 'Can I upload a masked Aadhaar copy during profile registration?',
        status: 'resolved',
        adminNotes: 'Replied via WhatsApp — masked Aadhaar is accepted.',
        emailNotificationQueued: true,
        createdAt: '2026-12-04T14:20:00.000Z'
      }
    ],
    partnerships: [
      {
        id: 'prt_1',
        org_name: 'Sahyadri Samaj Mandal',
        contact_person: 'Milind Deshpande',
        email: 'connect@sahyadrimandal.org',
        phone: '+91 98230 77812',
        type: 'Community / Samaj Mandal',
        city: 'Pune',
        url: 'https://sahyadrimandal.example.org',
        details: 'Community welfare body organizing annual Vadhu-Var Melava events across Pune district.',
        status: 'approved',
        adminNotes: 'Verified community partner since Nov 2026.',
        createdAt: '2026-11-18T12:00:00.000Z'
      },
      {
        id: 'prt_2',
        org_name: 'Mangalam Vivaah Kendra',
        contact_person: 'Neha Patwardhan',
        email: 'neha@mangalamkendra.in',
        phone: '+91 98901 66234',
        type: 'Marriage Bureau',
        city: 'Nashik',
        url: 'https://mangalamkendra.example.in',
        details: 'Regional marriage bureau seeking referral integration for 300+ verified North Maharashtra families.',
        status: 'pending',
        adminNotes: '',
        createdAt: '2026-12-06T11:25:00.000Z'
      }
    ],
    settings: {
      siteTitle: 'Tujhi Saath',
      tagline: 'Where Two Souls Find Their Saath',
      officeAddress: 'Suite 304, Heritage Chambers, New Link Road, Andheri West, Mumbai, Maharashtra 400053',
      phone: '+91 98230 45120',
      email: 'info@tujhisaath.com',
      whatsapp: '919833194169',
      announcementBanner: 'Every profile is manually ID-verified by our team before going live.',
      heroHeading: 'Find Your Perfect Match',
      heroSubcopy: 'Verified profiles, Indian family values & dedicated matchmaking guidance.',
      requireAdminApproval: true,
      plans: [
        {
          id: 'basic',
          name: 'Basic',
          badge: '',
          price: 'Free',
          validity: 'Unlimited',
          features: [
            'Create & manage detailed profile',
            'Upload up to 5 gallery photos',
            'ID verification badge upon approval',
            'Browse verified match previews'
          ],
          cta: 'Register Free'
        },
        {
          id: 'premium',
          name: 'Premium',
          badge: 'POPULAR',
          price: '₹1,999',
          validity: '6 Months',
          features: [
            'Everything in Basic plan',
            'Unlock verified contact details',
            'Unlimited Express Interest & messaging',
            'Priority spotlight placement'
          ],
          cta: 'Choose Premium'
        },
        {
          id: 'assisted',
          name: 'Assisted',
          badge: 'CONCIERGE',
          price: '₹7,999',
          validity: '12 Months (Personal RM)',
          features: [
            'Everything in Premium plan',
            'Dedicated relationship manager',
            'Hand-curated family matches',
            'Personal meeting & call coordination'
          ],
          cta: 'Choose Assisted'
        }
      ]
    },
    activityLog: [
      { id: 'act_2', text: 'Mangalam Vivaah Kendra submitted a partnership application.', time: '2026-12-06T11:25:00.000Z' },
      { id: 'act_3', text: 'Shubhangi Kulkarni submitted an inquiry on Assisted Plan Guidance.', time: '2026-12-06T08:45:00.000Z' }
    ]
  };
}

function loadDb() {
  if (!fs.existsSync(DB_PATH)) {
    const db = createInitialDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
    return db;
  }
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  let migrated = false;

  // Migrate any legacy model-* image paths to verified real photography paths
  const fallbackMap = {
    'model-bride-1.jpg': 'assets/images/real/bride-2.jpg',
    'model-bride-2.jpg': 'assets/images/real/bride-1.jpg',
    'model-bride-3.jpg': 'assets/images/real/bride-royal-2.jpg',
    'model-groom-1.jpg': 'assets/images/real/groom-4.jpg',
    'model-groom-2.jpg': 'assets/images/real/groom-2.jpg',
    'model-groom-3.jpg': 'assets/images/real/groom-royal-1.jpg',
    'model-couple-1.jpg': 'assets/images/real/couple-outdoors.jpg',
    'model-couple-2.jpg': 'assets/images/real/couple-rose-petals.jpg',
    'bride-4.jpg': 'assets/images/real/bride-royal-2.jpg',
    'bride-5.jpg': 'assets/images/real/bride-royal-1.jpg',
    'groom-1.jpg': 'assets/images/real/groom-royal-1.jpg',
    'groom-5.jpg': 'assets/images/real/groom-royal-2.jpg',
    'couple-celebration.jpg': 'assets/images/real/couple-rose-petals.jpg'
  };
  const mapPhoto = (p) => {
    if (!p || typeof p !== 'string') return p;
    for (const [oldName, newPath] of Object.entries(fallbackMap)) {
      if (p.includes(oldName)) return newPath;
    }
    if (p.startsWith('assets/images/model-')) return 'assets/images/real/bride-2.jpg';
    return p;
  };

  if (Array.isArray(db.users)) {
    for (const u of db.users) {
      if (u.profile) {
        const nextPhoto = mapPhoto(u.profile.profile_photo);
        if (nextPhoto !== u.profile.profile_photo) {
          u.profile.profile_photo = nextPhoto;
          migrated = true;
        }
        if (Array.isArray(u.profile.photos)) {
          u.profile.photos = u.profile.photos.map(ph => {
            const np = mapPhoto(ph);
            if (np !== ph) migrated = true;
            return np;
          });
        }
      }
    }
  }

  // Migrate legacy Pune office address to Mumbai headquarters
  if (db.settings && typeof db.settings.officeAddress === 'string' &&
      (db.settings.officeAddress.includes('FC Road') || db.settings.officeAddress.includes('Shivajinagar, Pune'))) {
    db.settings.officeAddress = 'Suite 304, Heritage Chambers, New Link Road, Andheri West, Mumbai, Maharashtra 400053';
    migrated = true;
  }

  // Migrate default WhatsApp number to +91 98331 94169
  if (db.settings && db.settings.whatsapp === '919823045120') {
    db.settings.whatsapp = '919833194169';
    migrated = true;
  }

  // Migrate legacy Tuzhi Saath branding & default admin credential
  if (db.settings && db.settings.siteTitle === 'Tuzhi Saath') {
    db.settings.siteTitle = 'Tujhi Saath';
    migrated = true;
  }
  if (Array.isArray(db.users)) {
    const adminUser = db.users.find(u => u.id === 'usr_admin_1' || u.role === 'super_admin');
    if (adminUser) {
      const hadLegacyName = adminUser.profile && adminUser.profile.full_name === 'Tuzhi Saath Administrator';
      if (hadLegacyName) {
        adminUser.profile.full_name = 'Tujhi Saath Administrator';
        migrated = true;
      }
      if ((hadLegacyName || adminUser.updatedAt === adminUser.createdAt) && verifyPassword('Admin@Tuzhi2026', adminUser.passwordHash)) {
        adminUser.passwordHash = hashPassword('Admin@Tujhi2026');
        adminUser.updatedAt = new Date().toISOString();
        migrated = true;
      }
    }
  }

  if (!Array.isArray(db.messages)) { db.messages = []; migrated = true; }
  if (!Array.isArray(db.membershipRequests)) { db.membershipRequests = []; migrated = true; }

  // Migrate legacy "Pricing on request" placeholders to transparent plan pricing
  if (db.settings && Array.isArray(db.settings.plans)) {
    for (const pl of db.settings.plans) {
      if (pl.id === 'premium' && (!pl.price || /pricing on request/i.test(pl.price))) {
        pl.price = '₹1,999';
        pl.validity = '6 Months';
        if (!pl.cta || pl.cta === 'Enquire Now') pl.cta = 'Choose Premium';
        migrated = true;
      }
      if (pl.id === 'assisted' && (!pl.price || /pricing on request/i.test(pl.price))) {
        pl.price = '₹7,999';
        pl.validity = '12 Months (Personal RM)';
        if (!pl.cta || pl.cta === 'Talk to Our Team') pl.cta = 'Choose Assisted';
        migrated = true;
      }
    }
  }

  if (migrated) saveDb(db);
  return db;
}

function saveDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function signToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

const activeOtpChallenges = new Map();

function normalizeMobileDigits(raw, countryCode) {
  const digits = String(raw || '').replace(/\D/g, '');
  const ccDigits = String(countryCode || '').replace(/\D/g, '');
  if (!digits) return { full: '', local: '' };
  let local = digits;
  if (ccDigits && digits.startsWith(ccDigits) && digits.length > 10) {
    local = digits.slice(ccDigits.length);
  } else if (digits.length > 10 && digits.startsWith('91')) {
    local = digits.slice(2);
  }
  return { full: ccDigits ? ccDigits + local : digits, local };
}

function findUserByMobile(users, mobile, countryCode) {
  const { full, local } = normalizeMobileDigits(mobile, countryCode);
  if (!local || local.length < 7) return null;
  return users.find(u => {
    const uNorm = normalizeMobileDigits(u.mobile, u.countryCode || '+91');
    return uNorm.local === local || (full && uNorm.full === full);
  }) || null;
}

function hashOtp(cid, otp) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(`${cid}:${String(otp || '').trim()}`).digest('hex');
}

function pruneOtpChallenges() {
  const now = Date.now();
  for (const [cid, entry] of activeOtpChallenges.entries()) {
    if (!entry || entry.exp < now || entry.attemptsLeft <= 0) {
      activeOtpChallenges.delete(cid);
    }
  }
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

function getSessionUser(req, db) {
  const cookies = parseCookies(req);
  const tok = cookies.ts_session;
  const payload = verifyToken(tok);
  if (!payload) return null;
  return db.users.find(u => u.id === payload.uid) || null;
}

function getPreferredTargetGender(user) {
  if (!user || user.role !== 'user') return '';
  const pf = String((user.profile && user.profile.profile_for) || '').trim().toLowerCase();
  if (pf === 'groom' || pf === 'male') return 'bride';
  if (pf === 'bride' || pf === 'female') return 'groom';
  return '';
}

const BASIC_INTEREST_LIMIT = 5;

function planTierRank(plan) {
  const p = String(plan || 'Basic').toLowerCase();
  if (p === 'assisted' || p === 'concierge') return 2;
  if (p === 'premium') return 1;
  return 0;
}

function buildMembershipSummary(user, db) {
  const plan = user.membershipPlan || 'Basic';
  const isPremiumPlus = plan === 'Premium' || plan === 'Assisted' || user.role === 'super_admin';
  const isAssisted = plan === 'Assisted' || user.role === 'super_admin';
  const interestsUsed = (db.interests || []).filter(i => i.fromUserId === user.id).length;
  const reqs = (db.membershipRequests || []).filter(r => r.userId === user.id || (r.email && user.email && r.email.toLowerCase() === user.email.toLowerCase()));
  return {
    plan,
    interestLimit: isPremiumPlus ? null : BASIC_INTEREST_LIMIT,
    interestsUsed,
    canUnlockContacts: isPremiumPlus,
    canMessage: isPremiumPlus,
    isSpotlight: isPremiumPlus,
    hasRelationshipManager: isAssisted,
    relationshipManager: user.relationshipManager || (isAssisted ? 'Anjali Deshmukh · Andheri West, Mumbai Desk' : ''),
    expiresAt: user.membershipExpiresAt || null,
    latestRequest: reqs[0] || null
  };
}

function sanitizePublicProfile(u) {
  const p = u.profile || {};
  const defaultPhoto = p.profile_for === 'groom' ? 'assets/images/real/groom-4.jpg' : 'assets/images/real/bride-2.jpg';
  const plan = u.membershipPlan || 'Basic';
  return {
    id: u.id,
    roleTag: p.profile_for === 'bride' ? 'Bride' : 'Groom',
    profile_for: p.profile_for,
    firstName: (p.full_name || 'Member').split(' ')[0] + (p.full_name && p.full_name.includes(' ') ? ' ' + p.full_name.split(' ').slice(-1)[0][0] + '.' : ''),
    full_name: p.full_name,
    age: calcAge(p.dob) || 26,
    height: p.height || '5\' 5"',
    marital_status: p.marital_status || 'Never married',
    mother_tongue: p.mother_tongue || 'Marathi',
    diet: p.diet || 'Vegetarian',
    city: p.city || 'Mumbai',
    state: p.state || 'Maharashtra',
    religion: p.religion || 'Hindu',
    caste: p.caste || '',
    community: p.community || p.caste || '',
    education: p.degree || p.education || 'Graduate',
    occupation: p.occupation || 'Professional',
    family_type: p.family_type || 'Nuclear',
    native_place: p.native_place || '',
    about: p.about || '',
    profile_photo: p.profile_photo || defaultPhoto,
    photos: Array.isArray(p.photos) ? p.photos.slice(0, 5) : [],
    verified: u.verificationStatus === 'verified',
    membershipPlan: plan,
    isSpotlight: plan === 'Premium' || plan === 'Assisted'
  };
}

function sanitizePrivateUser(u, includeIdDoc) {
  const copy = {
    id: u.id,
    username: u.username,
    email: u.email,
    mobile: u.mobile,
    role: u.role,
    status: u.status,
    verificationStatus: u.verificationStatus,
    membershipPlan: u.membershipPlan,
    membershipExpiresAt: u.membershipExpiresAt || null,
    relationshipManager: u.relationshipManager || '',
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    profile: { ...(u.profile || {}) }
  };
  if (!includeIdDoc) delete copy.profile.id_document_data;
  return copy;
}

function saveBase64Attachment(dataUrl, prefix) {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return null;
  const m = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  const mime = m[1];
  const ext = mime === 'application/pdf' ? 'pdf' : (m[2] === 'jpeg' ? 'jpg' : m[2]);
  const buf = Buffer.from(m[3], 'base64');
  if (buf.length > 5 * 1024 * 1024) return null;
  const fname = `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, fname), buf);
  return `/api/uploads/${fname}`;
}

function sendJson(res, status, data, extraHeaders) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...(extraHeaders || {})
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > 12 * 1024 * 1024) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf'
};

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);

  try {
    // ---- API ROUTES ----
    if (pathname.startsWith('/api/')) {
      const db = loadDb();

      if (req.method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, { ok: true, mode: 'server', time: new Date().toISOString() });
      }

      if (req.method === 'GET' && pathname === '/api/public/config') {
        const approvedPartners = db.partnerships.filter(p => p.status === 'approved').map(p => ({
          id: p.id, org_name: p.org_name, type: p.type, city: p.city, url: p.url
        }));
        return sendJson(res, 200, {
          ok: true,
          settings: db.settings,
          approvedPartners,
          stats: {
            verifiedProfiles: db.users.filter(u => u.role === 'user' && u.status === 'active').length,
            approvedPartners: approvedPartners.length
          }
        });
      }

      if (req.method === 'GET' && pathname === '/api/public/featured-profiles') {
        const viewer = getSessionUser(req, db);
        const enforcedGender = getPreferredTargetGender(viewer);
        const gender = enforcedGender || parsedUrl.searchParams.get('gender') || 'all';
        const religion = parsedUrl.searchParams.get('religion') || '';
        const city = (parsedUrl.searchParams.get('city') || '').trim().toLowerCase();
        const marital = (parsedUrl.searchParams.get('marital_status') || '').trim().toLowerCase();
        const q = (parsedUrl.searchParams.get('q') || '').trim().toLowerCase();
        const minAge = Number(parsedUrl.searchParams.get('minAge') || 18);
        const maxAge = Number(parsedUrl.searchParams.get('maxAge') || 65);

        const list = db.users
          .filter(u => u.role === 'user' && u.status === 'active')
          .map(sanitizePublicProfile)
          .filter(p => (gender === 'all' || p.profile_for === gender))
          .filter(p => (!religion || religion === 'Any' || p.religion === religion))
          .filter(p => (!marital || marital === 'any' || p.marital_status.toLowerCase() === marital))
          .filter(p => (!city || city === 'all' || p.city.toLowerCase().includes(city) || p.state.toLowerCase().includes(city)))
          .filter(p => (!q || [p.firstName, p.city, p.community, p.caste, p.education, p.occupation, p.about].join(' ').toLowerCase().includes(q)))
          .filter(p => p.age >= minAge && p.age <= maxAge)
          .sort((a, b) => planTierRank(b.membershipPlan) - planTierRank(a.membershipPlan));

        return sendJson(res, 200, { ok: true, profiles: list });
      }

      if (req.method === 'POST' && pathname === '/api/auth/register') {
        const body = await readJsonBody(req);
        if (body.website || body.ts_hp_guard) return sendJson(res, 400, { ok: false, error: 'Spam check triggered.' });
        const email = String(body.email || '').trim().toLowerCase();
        const username = String(body.username || '').trim();
        const password = String(body.password || '');
        const full_name = String(body.full_name || '').trim();
        if (!email || !username || password.length < 8 || !full_name) {
          return sendJson(res, 400, { ok: false, error: 'Please complete all required registration fields.' });
        }
        if (db.users.some(u => u.email === email || u.username.toLowerCase() === username.toLowerCase())) {
          return sendJson(res, 409, { ok: false, error: 'Email or username is already registered.' });
        }

        const photoUrl = saveBase64Attachment(body.profile_photo_data, 'profile') ||
          (body.profile_for === 'groom' ? 'assets/images/real/groom-4.jpg' : 'assets/images/real/bride-2.jpg');
        const extraPhotos = [];
        if (Array.isArray(body.photos_data)) {
          for (const ph of body.photos_data.slice(0, 5)) {
            const u = saveBase64Attachment(ph, 'gallery');
            if (u) extraPhotos.push(u);
          }
        }
        const idDocUrl = saveBase64Attachment(body.id_document_data, 'iddoc') || '';
        const biodataDocUrl = saveBase64Attachment(body.biodata_document_data, 'biodata') || '';

        const profile = {
          profile_for: body.profile_for === 'groom' ? 'groom' : 'bride',
          created_by: String(body.created_by || 'Self'),
          full_name,
          dob: String(body.dob || ''),
          height: String(body.height || ''),
          marital_status: String(body.marital_status || ''),
          mother_tongue: String(body.mother_tongue || ''),
          diet: String(body.diet || ''),
          complexion: String(body.complexion || ''),
          city: String(body.city || ''),
          state: String(body.state || ''),
          country: String(body.country || 'India'),
          about: String(body.about || ''),
          religion: String(body.religion || ''),
          caste: String(body.caste || ''),
          sub_caste: String(body.sub_caste || ''),
          community: String(body.community || ''),
          gotra: String(body.gotra || ''),
          rashi: String(body.rashi || ''),
          manglik: String(body.manglik || ''),
          education: String(body.education || ''),
          degree: String(body.degree || ''),
          occupation: String(body.occupation || ''),
          company: String(body.company || ''),
          income: String(body.income || ''),
          work_location: String(body.work_location || ''),
          father_name: String(body.father_name || ''),
          father_occupation: String(body.father_occupation || ''),
          mother_name: String(body.mother_name || ''),
          mother_occupation: String(body.mother_occupation || ''),
          brothers: String(body.brothers || '0'),
          sisters: String(body.sisters || '0'),
          family_type: String(body.family_type || ''),
          native_place: String(body.native_place || ''),
          profile_photo: photoUrl,
          photos: extraPhotos,
          id_type: String(body.id_type || ''),
          id_document_name: String(body.id_document_name || ''),
          id_document_url: idDocUrl,
          biodata_source: String(body.biodata_source || 'manual'),
          biodata_document_name: String(body.biodata_document_name || ''),
          biodata_document_url: biodataDocUrl
        };
        profile.completionPct = calcCompletion(profile);

        const now = new Date().toISOString();
        const requireApproval = db.settings.requireAdminApproval !== false;
        const newUser = {
          id: 'usr_' + crypto.randomBytes(6).toString('hex'),
          username,
          email,
          countryCode: String(body.country_code || '+91'),
          mobile: String(body.mobile || ''),
          role: 'user',
          status: requireApproval ? 'pending' : 'active',
          verificationStatus: requireApproval ? 'pending' : 'verified',
          membershipPlan: 'Basic',
          passwordHash: hashPassword(password),
          createdAt: now,
          updatedAt: now,
          profile
        };

        db.users.unshift(newUser);
        db.activityLog.unshift({
          id: 'act_' + Date.now(),
          text: `${full_name} (${profile.profile_for}) registered — status: ${newUser.status}.`,
          time: now
        });
        saveDb(db);
        return sendJson(res, 201, { ok: true, user: sanitizePrivateUser(newUser, false) });
      }

      if (req.method === 'POST' && pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        if (body.website) return sendJson(res, 400, { ok: false, error: 'Spam check triggered.' });
        const loginId = String(body.login || '').trim().toLowerCase();
        const password = String(body.password || '');
        const requestedRole = body.role === 'admin' ? 'super_admin' : 'user';

        const user = db.users.find(u => u.email.toLowerCase() === loginId || u.username.toLowerCase() === loginId);
        if (!user || !verifyPassword(password, user.passwordHash)) {
          return sendJson(res, 401, { ok: false, error: 'Invalid email/username or password.' });
        }
        if (requestedRole === 'super_admin' && user.role !== 'super_admin') {
          return sendJson(res, 403, { ok: false, error: 'Super Admin access is restricted to authorised administrators.' });
        }
        if (user.status === 'deactivated') {
          return sendJson(res, 403, { ok: false, error: 'Your account has been deactivated. Contact Tujhi Saath support.' });
        }

        const exp = Date.now() + (body.remember ? 14 : 1) * 24 * 60 * 60 * 1000;
        const token = signToken({ uid: user.id, role: user.role, exp });
        return sendJson(
          res,
          200,
          { ok: true, user: sanitizePrivateUser(user, false) },
          { 'Set-Cookie': `ts_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.round((exp - Date.now()) / 1000)}` }
        );
      }

      if (req.method === 'POST' && pathname === '/api/auth/request-otp') {
        const body = await readJsonBody(req);
        if (body.website) return sendJson(res, 400, { ok: false, error: 'Spam check triggered.' });
        pruneOtpChallenges();
        const channel = body.channel === 'email' ? 'email' : 'mobile';
        const countryCode = String(body.countryCode || '+91').trim();
        let user = null;
        let maskedTarget = '';
        let prefill = {};

        if (channel === 'email') {
          const email = String(body.email || '').trim().toLowerCase();
          if (!email || !email.includes('@')) {
            return sendJson(res, 400, { ok: false, error: 'Please enter a valid email address.' });
          }
          user = db.users.find(u => u.email.toLowerCase() === email) || null;
          maskedTarget = email;
          prefill = { email };
          if (!user) {
            return sendJson(res, 404, { ok: false, notRegistered: true, prefill, error: 'No member profile found for this email. Create a free profile to continue.' });
          }
        } else {
          const mobileRaw = String(body.mobile || '').trim();
          const norm = normalizeMobileDigits(mobileRaw, countryCode);
          if (!norm.local || norm.local.length < 7 || norm.local.length > 15) {
            return sendJson(res, 400, { ok: false, error: 'Please enter a valid mobile number.' });
          }
          user = findUserByMobile(db.users, mobileRaw, countryCode);
          maskedTarget = `${countryCode} ${norm.local}`;
          prefill = { mobile: norm.local, countryCode };
          if (!user) {
            return sendJson(res, 404, { ok: false, notRegistered: true, prefill, error: 'No member profile found with this mobile number. Create a free profile to continue.' });
          }
        }

        if (user.role === 'super_admin') {
          return sendJson(res, 403, { ok: false, error: 'Super Admin accounts must sign in using "Login with Password".' });
        }
        if (user.status === 'deactivated') {
          return sendJson(res, 403, { ok: false, error: 'Your account has been deactivated. Contact Tujhi Saath support.' });
        }

        const cid = crypto.randomBytes(12).toString('hex');
        const otp = String(crypto.randomInt(100000, 1000000));
        const exp = Date.now() + 5 * 60 * 1000;
        activeOtpChallenges.set(cid, { uid: user.id, attemptsLeft: 5, exp });
        const challengeToken = signToken({ cid, uid: user.id, channel, otpHash: hashOtp(cid, otp), exp });

        return sendJson(res, 200, {
          ok: true,
          channel,
          maskedTarget,
          challengeToken,
          expiresInSeconds: 300,
          demoMode: true,
          demoOtp: otp
        });
      }

      if (req.method === 'POST' && pathname === '/api/auth/verify-otp') {
        const body = await readJsonBody(req);
        pruneOtpChallenges();
        const payload = verifyToken(String(body.challengeToken || ''));
        const otp = String(body.otp || '').trim();
        if (!payload || !payload.cid) {
          return sendJson(res, 401, { ok: false, error: 'OTP session expired. Please request a new OTP.' });
        }
        const entry = activeOtpChallenges.get(payload.cid);
        if (!entry || entry.exp < Date.now() || entry.attemptsLeft <= 0) {
          activeOtpChallenges.delete(payload.cid);
          return sendJson(res, 401, { ok: false, error: 'OTP expired or too many failed attempts. Please request a new OTP.' });
        }

        const candBuf = Buffer.from(hashOtp(payload.cid, otp), 'hex');
        const expBuf = Buffer.from(payload.otpHash, 'hex');
        if (candBuf.length !== expBuf.length || !crypto.timingSafeEqual(candBuf, expBuf)) {
          entry.attemptsLeft -= 1;
          if (entry.attemptsLeft <= 0) activeOtpChallenges.delete(payload.cid);
          return sendJson(res, 401, { ok: false, error: `Invalid OTP. ${Math.max(0, entry.attemptsLeft)} attempt(s) remaining.` });
        }

        activeOtpChallenges.delete(payload.cid);
        const user = db.users.find(u => u.id === payload.uid);
        if (!user || user.role === 'super_admin') {
          return sendJson(res, 403, { ok: false, error: 'Account cannot sign in via OTP.' });
        }
        if (user.status === 'deactivated') {
          return sendJson(res, 403, { ok: false, error: 'Your account has been deactivated. Contact Tujhi Saath support.' });
        }

        const exp = Date.now() + 7 * 24 * 60 * 60 * 1000;
        const token = signToken({ uid: user.id, role: user.role, exp });
        return sendJson(
          res,
          200,
          { ok: true, user: sanitizePrivateUser(user, false) },
          { 'Set-Cookie': `ts_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.round((exp - Date.now()) / 1000)}` }
        );
      }

      if (req.method === 'POST' && pathname === '/api/auth/google') {
        const body = await readJsonBody(req);
        const email = String(body.email || '').trim().toLowerCase();
        const name = String(body.name || '').trim();
        if (!email || !email.includes('@')) {
          return sendJson(res, 400, { ok: false, error: 'Please enter a valid Google email address.' });
        }
        const user = db.users.find(u => u.email.toLowerCase() === email) || null;
        if (!user) {
          return sendJson(res, 200, { ok: true, registered: false, email, name });
        }
        if (user.role === 'super_admin') {
          return sendJson(res, 403, { ok: false, error: 'Super Admin accounts must sign in using "Login with Password".' });
        }
        if (user.status === 'deactivated') {
          return sendJson(res, 403, { ok: false, error: 'Your account has been deactivated. Contact Tujhi Saath support.' });
        }
        const exp = Date.now() + 7 * 24 * 60 * 60 * 1000;
        const token = signToken({ uid: user.id, role: user.role, exp });
        return sendJson(
          res,
          200,
          { ok: true, registered: true, user: sanitizePrivateUser(user, false) },
          { 'Set-Cookie': `ts_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.round((exp - Date.now()) / 1000)}` }
        );
      }

      if (req.method === 'POST' && pathname === '/api/auth/logout') {
        return sendJson(res, 200, { ok: true }, { 'Set-Cookie': 'ts_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0' });
      }

      if (req.method === 'POST' && pathname === '/api/auth/forgot-password') {
        const body = await readJsonBody(req);
        const email = String(body.email || '').trim().toLowerCase();
        const user = db.users.find(u => u.email.toLowerCase() === email);
        if (user && body.newPassword && String(body.newPassword).length >= 8) {
          user.passwordHash = hashPassword(body.newPassword);
          user.updatedAt = new Date().toISOString();
          saveDb(db);
          return sendJson(res, 200, { ok: true, message: 'Password has been updated. You can now sign in with your new password.' });
        }
        return sendJson(res, 200, { ok: true, message: 'If this email is registered, a password reset link has been prepared.' });
      }

      if (req.method === 'GET' && pathname === '/api/me') {
        const user = getSessionUser(req, db);
        if (!user) return sendJson(res, 401, { ok: false, error: 'Not authenticated.' });
        const sent = db.interests.filter(i => i.fromUserId === user.id).map(i => {
          const target = db.users.find(u => u.id === i.toUserId);
          return { ...i, target: target ? sanitizePublicProfile(target) : null };
        });
        const received = db.interests.filter(i => i.toUserId === user.id).map(i => {
          const sender = db.users.find(u => u.id === i.fromUserId);
          return { ...i, sender: sender ? sanitizePublicProfile(sender) : null };
        });
        return sendJson(res, 200, {
          ok: true,
          user: sanitizePrivateUser(user, false),
          interests: { sent, received },
          membership: buildMembershipSummary(user, db)
        });
      }

      if (req.method === 'PUT' && pathname === '/api/me/profile') {
        const user = getSessionUser(req, db);
        if (!user) return sendJson(res, 401, { ok: false, error: 'Not authenticated.' });
        const body = await readJsonBody(req);
        const allowed = [
          'created_by', 'full_name', 'dob', 'height', 'marital_status', 'mother_tongue',
          'diet', 'complexion', 'city', 'state', 'country', 'about', 'religion', 'caste',
          'sub_caste', 'community', 'gotra', 'rashi', 'manglik', 'education', 'degree',
          'occupation', 'company', 'income', 'work_location', 'father_name', 'father_occupation',
          'mother_name', 'mother_occupation', 'brothers', 'sisters', 'family_type', 'native_place'
        ];
        for (const k of allowed) {
          if (body[k] !== undefined) user.profile[k] = String(body[k]);
        }
        if (body.mobile !== undefined) user.mobile = String(body.mobile);
        if (body.profile_photo_data) {
          const photoUrl = saveBase64Attachment(body.profile_photo_data, 'profile');
          if (photoUrl) user.profile.profile_photo = photoUrl;
        }
        if (Array.isArray(body.photos_data)) {
          const nextGallery = [];
          for (const item of body.photos_data.slice(0, 5)) {
            if (typeof item !== 'string' || !item) continue;
            if (item.startsWith('data:')) {
              const saved = saveBase64Attachment(item, 'gallery');
              if (saved) nextGallery.push(saved);
            } else if (item.startsWith('/api/uploads/') || item.startsWith('assets/')) {
              nextGallery.push(item);
            }
          }
          user.profile.photos = nextGallery;
        }
        user.profile.completionPct = calcCompletion(user.profile);
        user.updatedAt = new Date().toISOString();
        saveDb(db);
        return sendJson(res, 200, { ok: true, user: sanitizePrivateUser(user, false) });
      }

      if (req.method === 'POST' && pathname === '/api/me/password') {
        const user = getSessionUser(req, db);
        if (!user) return sendJson(res, 401, { ok: false, error: 'Not authenticated.' });
        const body = await readJsonBody(req);
        if (!verifyPassword(body.currentPassword || '', user.passwordHash)) {
          return sendJson(res, 400, { ok: false, error: 'Current password is incorrect.' });
        }
        if (!body.newPassword || String(body.newPassword).length < 8) {
          return sendJson(res, 400, { ok: false, error: 'New password must be at least 8 characters.' });
        }
        user.passwordHash = hashPassword(body.newPassword);
        user.updatedAt = new Date().toISOString();
        saveDb(db);
        return sendJson(res, 200, { ok: true });
      }

      if (req.method === 'GET' && pathname === '/api/matches') {
        const user = getSessionUser(req, db);
        if (!user) return sendJson(res, 401, { ok: false, error: 'Please log in to browse member matches.' });
        const enforcedGender = getPreferredTargetGender(user);
        const gender = enforcedGender || parsedUrl.searchParams.get('gender') || 'all';
        const religion = parsedUrl.searchParams.get('religion') || '';
        const city = (parsedUrl.searchParams.get('city') || '').trim().toLowerCase();
        const matches = db.users
          .filter(u => u.role === 'user' && u.status === 'active' && u.id !== user.id)
          .map(u => {
            const pub = sanitizePublicProfile(u);
            pub.education_full = u.profile.education;
            pub.company = u.profile.company;
            pub.family_type = u.profile.family_type;
            pub.mother_tongue = u.profile.mother_tongue;
            if (user.membershipPlan === 'Premium' || user.membershipPlan === 'Assisted' || user.role === 'super_admin') {
              pub.contactUnlocked = true;
              pub.mobile = u.mobile;
              pub.email = u.email;
            }
            return pub;
          })
          .filter(p => (gender === 'all' || p.profile_for === gender))
          .filter(p => (!religion || religion === 'Any' || p.religion === religion))
          .filter(p => (!city || p.city.toLowerCase().includes(city) || p.state.toLowerCase().includes(city)))
          .sort((a, b) => planTierRank(b.membershipPlan) - planTierRank(a.membershipPlan));
        return sendJson(res, 200, { ok: true, matches });
      }

      if (req.method === 'POST' && pathname === '/api/matches/interest') {
        const user = getSessionUser(req, db);
        if (!user) return sendJson(res, 401, { ok: false, error: 'Please log in to send an interest.' });
        const body = await readJsonBody(req);
        const toUserId = String(body.toUserId || '');
        if (!toUserId || !db.users.some(u => u.id === toUserId)) {
          return sendJson(res, 404, { ok: false, error: 'Target profile not found.' });
        }
        const existing = db.interests.find(i => i.fromUserId === user.id && i.toUserId === toUserId);
        if (existing) return sendJson(res, 200, { ok: true, alreadySent: true, interest: existing });
        const plan = user.membershipPlan || 'Basic';
        if (plan === 'Basic' && user.role === 'user') {
          const sentCount = db.interests.filter(i => i.fromUserId === user.id).length;
          if (sentCount >= BASIC_INTEREST_LIMIT) {
            return sendJson(res, 403, {
              ok: false,
              upgradeRequired: true,
              error: `Basic plan includes up to ${BASIC_INTEREST_LIMIT} Express Interests. Upgrade to Premium for unlimited Express Interests & messaging.`
            });
          }
        }
        const item = {
          id: 'int_' + crypto.randomBytes(5).toString('hex'),
          fromUserId: user.id,
          toUserId,
          message: String(body.message || 'Interested in connecting with your family.'),
          status: 'sent',
          createdAt: new Date().toISOString()
        };
        db.interests.unshift(item);
        saveDb(db);
        return sendJson(res, 201, { ok: true, interest: item });
      }

      if (req.method === 'GET' && pathname === '/api/messages') {
        const user = getSessionUser(req, db);
        if (!user) return sendJson(res, 401, { ok: false, error: 'Please log in to view messages.' });
        const withUserId = parsedUrl.searchParams.get('withUserId') || '';
        const list = (db.messages || [])
          .filter(m => m.fromUserId === user.id || m.toUserId === user.id)
          .filter(m => !withUserId || m.fromUserId === withUserId || m.toUserId === withUserId)
          .map(m => {
            const peerId = m.fromUserId === user.id ? m.toUserId : m.fromUserId;
            const peer = db.users.find(u => u.id === peerId);
            return { ...m, direction: m.fromUserId === user.id ? 'sent' : 'received', peer: peer ? sanitizePublicProfile(peer) : null };
          });
        return sendJson(res, 200, { ok: true, messages: list });
      }

      if (req.method === 'POST' && pathname === '/api/messages') {
        const user = getSessionUser(req, db);
        if (!user) return sendJson(res, 401, { ok: false, error: 'Please log in to send messages.' });
        const plan = user.membershipPlan || 'Basic';
        if (plan !== 'Premium' && plan !== 'Assisted' && user.role !== 'super_admin') {
          return sendJson(res, 403, {
            ok: false,
            upgradeRequired: true,
            error: 'Direct messaging is unlocked on Premium and Assisted plans. Request an upgrade to connect directly.'
          });
        }
        const body = await readJsonBody(req);
        const toUserId = String(body.toUserId || '');
        const text = String(body.text || '').trim().slice(0, 1000);
        if (!text) return sendJson(res, 400, { ok: false, error: 'Message text cannot be empty.' });
        const target = db.users.find(u => u.id === toUserId && u.role === 'user' && u.status === 'active');
        if (!target) return sendJson(res, 404, { ok: false, error: 'Recipient profile not found or inactive.' });
        const enforcedGender = getPreferredTargetGender(user);
        if (enforcedGender && target.profile?.profile_for !== enforcedGender) {
          return sendJson(res, 403, { ok: false, error: 'You can only message profiles matching your match preferences.' });
        }
        const msg = {
          id: 'msg_' + crypto.randomBytes(5).toString('hex'),
          fromUserId: user.id,
          toUserId,
          text,
          createdAt: new Date().toISOString()
        };
        db.messages.unshift(msg);
        saveDb(db);
        return sendJson(res, 201, { ok: true, message: msg });
      }

      if (req.method === 'POST' && pathname === '/api/membership/request') {
        const body = await readJsonBody(req);
        const sessionUser = getSessionUser(req, db);
        const plan = ['Premium', 'Assisted', 'Basic'].includes(body.plan) ? body.plan : 'Premium';
        const name = String(body.name || (sessionUser && sessionUser.profile?.full_name) || '').trim();
        const phone = String(body.phone || (sessionUser && sessionUser.mobile) || '').trim();
        const email = String(body.email || (sessionUser && sessionUser.email) || '').trim();
        const preferredContact = String(body.preferredContact || 'WhatsApp').trim();
        const notes = String(body.message || '').trim();
        if (!name || !phone || !email) {
          return sendJson(res, 400, { ok: false, error: 'Name, phone number, and email are required.' });
        }
        const now = new Date().toISOString();
        const reqItem = {
          id: 'mreq_' + crypto.randomBytes(5).toString('hex'),
          userId: sessionUser ? sessionUser.id : null,
          username: sessionUser ? sessionUser.username : '',
          plan,
          name,
          phone,
          email,
          preferredContact,
          message: notes || `Requesting ${plan} membership guidance via ${preferredContact}.`,
          status: 'pending',
          adminNotes: '',
          createdAt: now
        };
        db.membershipRequests.unshift(reqItem);
        db.inquiries.unshift({
          id: 'inq_' + crypto.randomBytes(5).toString('hex'),
          name,
          phone,
          email,
          subject: `Membership Plan Request: ${plan}`,
          message: `[${preferredContact}] ${reqItem.message}`,
          status: 'new',
          adminNotes: `Linked request ${reqItem.id}`,
          emailNotificationQueued: true,
          createdAt: now
        });
        db.activityLog.unshift({
          id: 'act_' + Date.now(),
          text: `${name} requested ${plan} membership (${preferredContact}).`,
          time: now
        });
        saveDb(db);
        return sendJson(res, 201, { ok: true, request: reqItem });
      }

      if (req.method === 'POST' && pathname === '/api/membership/checkout') {
        const body = await readJsonBody(req);
        const sessionUser = getSessionUser(req, db);
        const plan = body.plan === 'Assisted' ? 'Assisted' : 'Premium';
        const paymentMethod = String(body.paymentMethod || 'UPI').trim();
        const planObj = (db.settings.plans || []).find(p => String(p.name).toLowerCase() === plan.toLowerCase());
        const amountLabel = (planObj && planObj.price) || (plan === 'Assisted' ? '₹7,999' : '₹1,999');
        const name = String(body.name || (sessionUser && sessionUser.profile?.full_name) || '').trim();
        const phone = String(body.phone || (sessionUser && sessionUser.mobile) || '').trim();
        const email = String(body.email || (sessionUser && sessionUser.email) || '').trim();
        if (!name || !phone || !email) {
          return sendJson(res, 400, { ok: false, error: 'Name, mobile number, and email are required to complete checkout.' });
        }
        const now = new Date().toISOString();
        const paymentId = 'pay_demo_' + crypto.randomBytes(4).toString('hex');
        const canActivateNow = Boolean(sessionUser && sessionUser.role === 'user');
        const reqItem = {
          id: 'mreq_' + crypto.randomBytes(5).toString('hex'),
          userId: sessionUser ? sessionUser.id : null,
          username: sessionUser ? sessionUser.username : '',
          plan,
          amount: amountLabel,
          paymentId,
          paymentMethod,
          paymentMode: 'demo',
          name,
          phone,
          email,
          preferredContact: paymentMethod,
          message: `Demo Checkout (${paymentMethod} · ${amountLabel}) — Ref: ${paymentId}`,
          status: canActivateNow ? 'approved' : 'pending',
          adminNotes: canActivateNow ? `Instant Demo Payment ${paymentId}` : `Pre-registration payment ${paymentId}`,
          createdAt: now
        };
        db.membershipRequests.unshift(reqItem);

        if (canActivateNow) {
          sessionUser.membershipPlan = plan;
          const months = plan === 'Assisted' ? 12 : 6;
          const expDate = new Date();
          expDate.setMonth(expDate.getMonth() + months);
          sessionUser.membershipExpiresAt = expDate.toISOString();
          if (plan === 'Assisted') {
            sessionUser.relationshipManager = sessionUser.relationshipManager || 'Anjali Deshmukh · Andheri West, Mumbai Desk';
          }
          sessionUser.updatedAt = now;
        } else {
          db.inquiries.unshift({
            id: 'inq_' + crypto.randomBytes(5).toString('hex'),
            name, phone, email,
            subject: `Membership Checkout (${plan} · ${amountLabel})`,
            message: reqItem.message,
            status: 'new',
            adminNotes: `Linked ${reqItem.id}`,
            emailNotificationQueued: true,
            createdAt: now
          });
        }

        db.activityLog.unshift({
          id: 'act_' + Date.now(),
          text: `${name} completed ${plan} checkout (${amountLabel} via ${paymentMethod}) — ${canActivateNow ? 'Activated' : 'Awaiting registration'}.`,
          time: now
        });
        saveDb(db);
        return sendJson(res, 201, {
          ok: true,
          activated: canActivateNow,
          paymentId,
          amount: amountLabel,
          request: reqItem,
          user: canActivateNow ? sanitizePrivateUser(sessionUser, false) : null
        });
      }

      if (req.method === 'POST' && pathname === '/api/inquiries') {
        const body = await readJsonBody(req);
        if (body.website) return sendJson(res, 400, { ok: false, error: 'Spam check triggered.' });
        if (!body.name || !body.phone || !body.email || !body.message) {
          return sendJson(res, 400, { ok: false, error: 'Please complete all required inquiry fields.' });
        }
        const now = new Date().toISOString();
        const inq = {
          id: 'inq_' + crypto.randomBytes(5).toString('hex'),
          name: String(body.name).trim(),
          phone: String(body.phone).trim(),
          email: String(body.email).trim(),
          subject: String(body.subject || 'General Matrimony Inquiry').trim(),
          message: String(body.message).trim(),
          status: 'new',
          adminNotes: '',
          emailNotificationQueued: true,
          createdAt: now
        };
        db.inquiries.unshift(inq);
        db.activityLog.unshift({ id: 'act_' + Date.now(), text: `New inquiry received from ${inq.name}.`, time: now });
        saveDb(db);
        return sendJson(res, 201, { ok: true, inquiry: inq });
      }

      if (req.method === 'POST' && pathname === '/api/partnerships') {
        const body = await readJsonBody(req);
        if (body.website) return sendJson(res, 400, { ok: false, error: 'Spam check triggered.' });
        if (!body.org_name || !body.contact_person || !body.email || !body.phone || !body.details) {
          return sendJson(res, 400, { ok: false, error: 'Please complete all required partnership fields.' });
        }
        const now = new Date().toISOString();
        const prt = {
          id: 'prt_' + crypto.randomBytes(5).toString('hex'),
          org_name: String(body.org_name).trim(),
          contact_person: String(body.contact_person).trim(),
          email: String(body.email).trim(),
          phone: String(body.phone).trim(),
          type: String(body.type || 'Other').trim(),
          city: String(body.city || '').trim(),
          url: String(body.url || '').trim(),
          details: String(body.details).trim(),
          status: 'pending',
          adminNotes: '',
          createdAt: now
        };
        db.partnerships.unshift(prt);
        db.activityLog.unshift({ id: 'act_' + Date.now(), text: `Partnership application submitted by ${prt.org_name}.`, time: now });
        saveDb(db);
        return sendJson(res, 201, { ok: true, partnership: prt });
      }

      // ---- SECURED UPLOAD SERVING ----
      if (req.method === 'GET' && pathname.startsWith('/api/uploads/')) {
        const fname = path.basename(pathname);
        const fpath = path.join(UPLOAD_DIR, fname);
        if (!fs.existsSync(fpath)) return sendJson(res, 404, { ok: false, error: 'File not found.' });
        if (fname.startsWith('iddoc_') || fname.startsWith('biodata_')) {
          const user = getSessionUser(req, db);
          if (!user || user.role !== 'super_admin') {
            return sendJson(res, 403, { ok: false, error: 'Private verification documents are restricted to Super Admin.' });
          }
        }
        const ext = path.extname(fname).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        return fs.createReadStream(fpath).pipe(res);
      }

      // ---- SUPER ADMIN ROUTES ----
      if (pathname.startsWith('/api/admin/')) {
        const admin = getSessionUser(req, db);
        if (!admin || admin.role !== 'super_admin') {
          return sendJson(res, 403, { ok: false, error: 'Super Admin authentication required.' });
        }

        if (req.method === 'GET' && pathname === '/api/admin/overview') {
          const members = db.users.filter(u => u.role === 'user');
          const stats = {
            totalUsers: members.length,
            activeUsers: members.filter(u => u.status === 'active').length,
            pendingUsers: members.filter(u => u.status === 'pending').length,
            deactivatedUsers: members.filter(u => u.status === 'deactivated').length,
            brides: members.filter(u => u.profile && u.profile.profile_for === 'bride').length,
            grooms: members.filter(u => u.profile && u.profile.profile_for === 'groom').length,
            totalInquiries: db.inquiries.length,
            newInquiries: db.inquiries.filter(i => i.status === 'new').length,
            totalPartnerships: db.partnerships.length,
            pendingPartnerships: db.partnerships.filter(p => p.status === 'pending').length,
            approvedPartners: db.partnerships.filter(p => p.status === 'approved').length,
            totalInterests: db.interests.length,
            totalMembershipRequests: (db.membershipRequests || []).length,
            pendingMembershipRequests: (db.membershipRequests || []).filter(r => r.status === 'pending').length
          };
          return sendJson(res, 200, {
            ok: true,
            stats,
            users: members.map(u => sanitizePrivateUser(u, true)),
            inquiries: db.inquiries,
            partnerships: db.partnerships,
            membershipRequests: db.membershipRequests || [],
            settings: db.settings,
            activityLog: db.activityLog.slice(0, 20)
          });
        }

        const userMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
        if (userMatch) {
          const uid = userMatch[1];
          const idx = db.users.findIndex(u => u.id === uid && u.role !== 'super_admin');
          if (idx === -1) return sendJson(res, 404, { ok: false, error: 'User not found.' });

          if (req.method === 'PATCH') {
            const body = await readJsonBody(req);
            const u = db.users[idx];
            if (body.status && ['pending', 'active', 'deactivated'].includes(body.status)) u.status = body.status;
            if (body.verificationStatus && ['pending', 'verified', 'rejected'].includes(body.verificationStatus)) u.verificationStatus = body.verificationStatus;
            if (body.membershipPlan) u.membershipPlan = String(body.membershipPlan);
            if (body.mobile !== undefined) u.mobile = String(body.mobile);
            if (body.email !== undefined) u.email = String(body.email);
            if (body.profile && typeof body.profile === 'object') {
              u.profile = { ...u.profile, ...body.profile };
              u.profile.completionPct = calcCompletion(u.profile);
            }
            u.updatedAt = new Date().toISOString();
            db.activityLog.unshift({
              id: 'act_' + Date.now(),
              text: `Admin updated ${u.profile.full_name || u.username} (status: ${u.status}, verification: ${u.verificationStatus}).`,
              time: u.updatedAt
            });
            saveDb(db);
            return sendJson(res, 200, { ok: true, user: sanitizePrivateUser(u, true) });
          }

          if (req.method === 'DELETE') {
            const removed = db.users.splice(idx, 1)[0];
            db.interests = (db.interests || []).filter(i => i.fromUserId !== uid && i.toUserId !== uid);
            db.activityLog.unshift({
              id: 'act_' + Date.now(),
              text: `Admin deleted user ${(removed.profile && removed.profile.full_name) || removed.username}.`,
              time: new Date().toISOString()
            });
            saveDb(db);
            return sendJson(res, 200, { ok: true });
          }
        }

        const inqMatch = pathname.match(/^\/api\/admin\/inquiries\/([^/]+)$/);
        if (inqMatch) {
          const idx = db.inquiries.findIndex(i => i.id === inqMatch[1]);
          if (idx === -1) return sendJson(res, 404, { ok: false, error: 'Inquiry not found.' });
          if (req.method === 'PATCH') {
            const body = await readJsonBody(req);
            if (body.status) db.inquiries[idx].status = String(body.status);
            if (body.adminNotes !== undefined) db.inquiries[idx].adminNotes = String(body.adminNotes);
            saveDb(db);
            return sendJson(res, 200, { ok: true, inquiry: db.inquiries[idx] });
          }
          if (req.method === 'DELETE') {
            db.inquiries.splice(idx, 1);
            saveDb(db);
            return sendJson(res, 200, { ok: true });
          }
        }

        const prtMatch = pathname.match(/^\/api\/admin\/partnerships\/([^/]+)$/);
        if (prtMatch) {
          const idx = db.partnerships.findIndex(p => p.id === prtMatch[1]);
          if (idx === -1) return sendJson(res, 404, { ok: false, error: 'Partnership not found.' });
          if (req.method === 'PATCH') {
            const body = await readJsonBody(req);
            if (body.status && ['pending', 'approved', 'rejected'].includes(body.status)) {
              db.partnerships[idx].status = body.status;
              db.activityLog.unshift({
                id: 'act_' + Date.now(),
                text: `Partnership ${db.partnerships[idx].org_name} marked as ${body.status}.`,
                time: new Date().toISOString()
              });
            }
            if (body.adminNotes !== undefined) db.partnerships[idx].adminNotes = String(body.adminNotes);
            saveDb(db);
            return sendJson(res, 200, { ok: true, partnership: db.partnerships[idx] });
          }
          if (req.method === 'DELETE') {
            db.partnerships.splice(idx, 1);
            saveDb(db);
            return sendJson(res, 200, { ok: true });
          }
        }

        const mreqMatch = pathname.match(/^\/api\/admin\/membership-requests\/([^/]+)$/);
        if (mreqMatch) {
          const idx = (db.membershipRequests || []).findIndex(r => r.id === mreqMatch[1]);
          if (idx === -1) return sendJson(res, 404, { ok: false, error: 'Membership request not found.' });
          const reqItem = db.membershipRequests[idx];
          if (req.method === 'PATCH') {
            const body = await readJsonBody(req);
            if (body.status && ['pending', 'contacted', 'approved', 'rejected'].includes(body.status)) {
              reqItem.status = body.status;
            }
            if (body.plan && ['Basic', 'Premium', 'Assisted'].includes(body.plan)) {
              reqItem.plan = body.plan;
            }
            if (body.adminNotes !== undefined) reqItem.adminNotes = String(body.adminNotes);
            reqItem.updatedAt = new Date().toISOString();

            if (reqItem.status === 'approved') {
              const targetUser = db.users.find(u =>
                (reqItem.userId && u.id === reqItem.userId) ||
                (reqItem.email && u.email.toLowerCase() === reqItem.email.toLowerCase())
              );
              if (targetUser && targetUser.role === 'user') {
                targetUser.membershipPlan = reqItem.plan;
                const months = Number(body.validityMonths) || (reqItem.plan === 'Assisted' ? 12 : 6);
                const expDate = new Date();
                expDate.setMonth(expDate.getMonth() + months);
                targetUser.membershipExpiresAt = expDate.toISOString();
                if (reqItem.plan === 'Assisted') {
                  targetUser.relationshipManager = String(body.relationshipManager || 'Anjali Deshmukh · Mumbai Desk');
                }
                targetUser.updatedAt = new Date().toISOString();
              }
              db.activityLog.unshift({
                id: 'act_' + Date.now(),
                text: `Admin approved ${reqItem.plan} plan for ${reqItem.name}.`,
                time: new Date().toISOString()
              });
            }
            saveDb(db);
            return sendJson(res, 200, { ok: true, request: reqItem });
          }
          if (req.method === 'DELETE') {
            db.membershipRequests.splice(idx, 1);
            saveDb(db);
            return sendJson(res, 200, { ok: true });
          }
        }

        if (req.method === 'PUT' && pathname === '/api/admin/settings') {
          const body = await readJsonBody(req);
          const s = db.settings;
          const keys = ['siteTitle', 'tagline', 'officeAddress', 'phone', 'email', 'whatsapp', 'announcementBanner', 'heroHeading', 'heroSubcopy'];
          for (const k of keys) {
            if (body[k] !== undefined) s[k] = String(body[k]);
          }
          if (body.requireAdminApproval !== undefined) s.requireAdminApproval = Boolean(body.requireAdminApproval);
          if (Array.isArray(body.plans)) s.plans = body.plans;
          db.activityLog.unshift({ id: 'act_' + Date.now(), text: 'Super Admin updated website settings & content.', time: new Date().toISOString() });
          saveDb(db);
          return sendJson(res, 200, { ok: true, settings: db.settings });
        }
      }

      return sendJson(res, 404, { ok: false, error: 'API endpoint not found.' });
    }

    // ---- STATIC FILE SERVING ----
    let relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    if (relPath.startsWith('data') || relPath.startsWith('.')) {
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
    sendJson(res, 500, { ok: false, error: err.message === 'PAYLOAD_TOO_LARGE' ? 'Uploaded file is too large.' : 'Internal server error.' });
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    loadDb();
    console.log(`Tujhi Saath server running at http://localhost:${PORT}`);
  });
}

module.exports = { server, loadDb, saveDb };
