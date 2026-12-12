/* =========================================================
   Tujhi Saath — Unified API & Local Persistence Layer
   Uses Node.js REST API (/api/*) when server.js is running,
   with seamless localStorage fallback for static preview.
   ========================================================= */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'ts_local_db_v5';
  const SESSION_KEY = 'ts_local_session_v4';
  const IDB_NAME = 'ts_local_uploads_v1';
  const IDB_STORE = 'files';
  let detectedMode = null; // 'server' | 'local'
  let modePromise = null;
  let healthInfo = { mode: 'local', storage: 'browser', cloudConfigured: false, isVercel: false };

  function openUploadsIdb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) return reject(new Error('IDB_UNSUPPORTED'));
      const req = global.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IDB_OPEN_FAILED'));
    });
  }

  async function saveUploadToBrowser(dataUrl, prefix) {
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return '';
    const key = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      const idb = await openUploadsIdb();
      await new Promise((resolve, reject) => {
        const tx = idb.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(dataUrl, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      idb.close();
      return `idb:${key}`;
    } catch (e) {
      return dataUrl.length <= 450000 ? dataUrl : '';
    }
  }

  async function getUploadFromBrowser(ref) {
    if (!ref || typeof ref !== 'string' || !ref.startsWith('idb:')) return ref || '';
    const key = ref.slice(4);
    try {
      const idb = await openUploadsIdb();
      const val = await new Promise((resolve, reject) => {
        const tx = idb.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result || '');
        req.onerror = () => reject(req.error);
      });
      idb.close();
      return val;
    } catch (e) {
      return '';
    }
  }

  function dataUrlToBlobUrl(dataUrl) {
    if (!dataUrl || !dataUrl.startsWith('data:')) return dataUrl || '';
    const parts = dataUrl.split(',');
    const meta = parts[0] || '';
    const mimeMatch = meta.match(/^data:([^;]+);base64$/);
    if (!mimeMatch || parts.length < 2) return dataUrl;
    const bin = atob(parts[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: mimeMatch[1] }));
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function calcAge(dob) {
    if (!dob) return 26;
    const d = new Date(dob);
    if (Number.isNaN(d.getTime())) return 26;
    return Math.floor((Date.now() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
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

  async function simpleHash(pw) {
    if (global.crypto && global.crypto.subtle && global.isSecureContext) {
      const buf = new TextEncoder().encode('ts_salt_' + pw);
      const digest = await global.crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 5381;
    const s = 'ts_salt_' + pw;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h) ^ s.charCodeAt(i);
    return 'f_' + (h >>> 0).toString(16);
  }

  async function detectMode() {
    if (detectedMode) return detectedMode;
    if (modePromise) return modePromise;
    modePromise = (async () => {
      if (global.location.protocol === 'file:') {
        detectedMode = 'local';
        healthInfo = { mode: 'local', storage: 'browser', cloudConfigured: false, isVercel: false };
        return 'local';
      }
      try {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 4500);
        const r = await fetch('/api/health', { signal: ctrl.signal });
        clearTimeout(tid);
        const ct = (r.headers.get('content-type') || '').toLowerCase();
        if (r.ok && ct.includes('application/json')) {
          const data = await r.json().catch(() => null);
          detectedMode = data && data.mode === 'server' ? 'server' : 'local';
          healthInfo = {
            mode: detectedMode,
            storage: (data && data.storage) || (detectedMode === 'server' ? 'server' : 'browser'),
            cloudConfigured: Boolean(data && data.cloudConfigured),
            isVercel: Boolean(data && data.isVercel)
          };
        } else {
          detectedMode = 'local';
          healthInfo = { mode: 'local', storage: 'browser', cloudConfigured: false, isVercel: false };
        }
      } catch (e) {
        detectedMode = 'local';
        healthInfo = { mode: 'local', storage: 'browser', cloudConfigured: false, isVercel: false };
      }
      return detectedMode;
    })();
    return modePromise;
  }

  async function ensureLocalDb() {
    try { localStorage.removeItem('ts_local_db_v4'); } catch (e) {}
    let raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) {}
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        let changed = false;
        if (parsed && parsed.settings) {
          if (parsed.settings.whatsapp === '919823045120') {
            parsed.settings.whatsapp = '919833194169';
            changed = true;
          }
          if (parsed.settings.siteTitle === 'Tuzhi Saath') {
            parsed.settings.siteTitle = 'Tujhi Saath';
            changed = true;
          }
        }
        if (parsed && Array.isArray(parsed.users)) {
          const adminUser = parsed.users.find(u => u.id === 'usr_admin_1' || u.role === 'super_admin');
          if (adminUser) {
            if (adminUser.profile && adminUser.profile.full_name === 'Tuzhi Saath Administrator') {
              adminUser.profile.full_name = 'Tujhi Saath Administrator';
              changed = true;
            }
            const legacyAdminHash = await simpleHash('Admin@Tuzhi2026');
            if (adminUser.passwordHash === legacyAdminHash) {
              adminUser.passwordHash = await simpleHash('Admin@Tujhi2026');
              changed = true;
            }
          }
        }
        if (!Array.isArray(parsed.messages)) { parsed.messages = []; changed = true; }
        if (!Array.isArray(parsed.membershipRequests)) { parsed.membershipRequests = []; changed = true; }
        if (!Array.isArray(parsed.loginLogs)) { parsed.loginLogs = []; changed = true; }
        if (!Array.isArray(parsed.authLeads)) { parsed.authLeads = []; changed = true; }
        if (parsed && parsed.settings && Array.isArray(parsed.settings.plans)) {
          for (const pl of parsed.settings.plans) {
            if (pl.id === 'premium' && (!pl.price || /pricing on request/i.test(pl.price))) {
              pl.price = '₹1,999';
              pl.validity = '6 Months';
              if (!pl.cta || pl.cta === 'Enquire Now') pl.cta = 'Choose Premium';
              changed = true;
            }
            if (pl.id === 'assisted' && (!pl.price || /pricing on request/i.test(pl.price))) {
              pl.price = '₹7,999';
              pl.validity = '12 Months (Personal RM)';
              if (!pl.cta || pl.cta === 'Talk to Our Team') pl.cta = 'Choose Assisted';
              changed = true;
            }
          }
        }
        if (changed) saveLocalDb(parsed);
        return parsed;
      } catch (e) {}
    }
    const adminHash = await simpleHash('Admin@Tujhi2026');
    const now = new Date().toISOString();
    const db = {
      users: [
        {
          id: 'usr_admin_1', username: 'superadmin', email: 'admin@tujhisaath.com', mobile: '9823045120',
          role: 'super_admin', status: 'active', verificationStatus: 'verified', membershipPlan: 'Concierge',
          passwordHash: adminHash, loginCount: 0, lastLoginAt: null, lastLoginMethod: '', createdAt: now, updatedAt: now,
          profile: { profile_for: 'admin', created_by: 'System', full_name: 'Tujhi Saath Administrator', city: 'Mumbai', state: 'Maharashtra', country: 'India', profile_photo: 'assets/logo.png', completionPct: 100 }
        }
      ],
      interests: [],
      messages: [],
      membershipRequests: [],
      loginLogs: [],
      authLeads: [],
      inquiries: [
        { id: 'inq_1', name: 'Shubhangi Kulkarni', phone: '+91 98231 55410', email: 'shubhangi.k@example.com', subject: 'Assisted Plan Guidance', message: 'Looking for assisted matchmaking options for my daughter based in Pune.', status: 'new', adminNotes: '', emailNotificationQueued: true, createdAt: '2026-12-06T08:45:00.000Z' },
        { id: 'inq_2', name: 'Prashant Sawant', phone: '+91 97650 11892', email: 'prashant.s@example.com', subject: 'Document Verification Query', message: 'Can I upload a masked Aadhaar copy during profile registration?', status: 'resolved', adminNotes: 'Replied via WhatsApp.', emailNotificationQueued: true, createdAt: '2026-12-04T14:20:00.000Z' }
      ],
      partnerships: [
        { id: 'prt_1', org_name: 'Sahyadri Samaj Mandal', contact_person: 'Milind Deshpande', email: 'connect@sahyadrimandal.org', phone: '+91 98230 77812', type: 'Community / Samaj Mandal', city: 'Pune', url: 'https://sahyadrimandal.example.org', details: 'Community welfare body organizing annual Vadhu-Var Melava events across Pune district.', status: 'approved', adminNotes: 'Verified community partner.', createdAt: '2026-11-18T12:00:00.000Z' },
        { id: 'prt_2', org_name: 'Mangalam Vivaah Kendra', contact_person: 'Neha Patwardhan', email: 'neha@mangalamkendra.in', phone: '+91 98901 66234', type: 'Marriage Bureau', city: 'Nashik', url: 'https://mangalamkendra.example.in', details: 'Regional marriage bureau seeking referral integration for 300+ verified North Maharashtra families.', status: 'pending', adminNotes: '', createdAt: '2026-12-06T11:25:00.000Z' }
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
          { id: 'basic', name: 'Basic', badge: '', price: 'Free', validity: 'Unlimited', features: ['Create & manage detailed profile', 'Upload up to 5 gallery photos', 'ID verification badge upon approval', 'Browse verified match previews'], cta: 'Register Free' },
          { id: 'premium', name: 'Premium', badge: 'POPULAR', price: '₹1,999', validity: '6 Months', features: ['Everything in Basic plan', 'Unlock verified contact details', 'Unlimited Express Interest & messaging', 'Priority spotlight placement'], cta: 'Choose Premium' },
          { id: 'assisted', name: 'Assisted', badge: 'CONCIERGE', price: '₹7,999', validity: '12 Months (Personal RM)', features: ['Everything in Premium plan', 'Dedicated relationship manager', 'Hand-curated family matches', 'Personal meeting & call coordination'], cta: 'Choose Assisted' }
        ]
      },
      activityLog: [
        { id: 'act_2', text: 'Mangalam Vivaah Kendra submitted a partnership application.', time: '2026-12-06T11:25:00.000Z' },
        { id: 'act_3', text: 'Shubhangi Kulkarni submitted an inquiry on Assisted Plan Guidance.', time: '2026-12-06T08:45:00.000Z' }
      ]
    };
    saveLocalDb(db);
    return db;
  }

  function saveLocalDb(db) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {
      throw new Error('Browser storage is full. Please upload smaller photos or clear older browser data.');
    }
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

  function buildLocalMembershipSummary(user, db) {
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
    const parts = String(p.full_name || 'Member').trim().split(/\s+/);
    const shortName = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
    const defaultPhoto = p.profile_for === 'groom' ? 'assets/images/real/groom-4.jpg' : 'assets/images/real/bride-2.jpg';
    const plan = u.membershipPlan || 'Basic';
    return {
      id: u.id,
      roleTag: p.profile_for === 'bride' ? 'Bride' : 'Groom',
      profile_for: p.profile_for,
      firstName: shortName,
      full_name: p.full_name,
      age: calcAge(p.dob),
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

  async function apiReq(method, url, body) {
    const opts = { method, headers: {} };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const r = await fetch(url, opts);
    const data = await r.json().catch(() => ({ ok: false, error: 'Invalid response' }));
    if (!r.ok) {
      const msg = (r.status === 404 && data.error === 'API endpoint not found.' && url.startsWith('/api/'))
        ? 'Please restart "node server.js" to activate the latest endpoints.'
        : (data.error || 'Request failed');
      const err = new Error(msg);
      if (data.notRegistered) err.notRegistered = true;
      if (data.prefill) err.prefill = data.prefill;
      if (data.upgradeRequired) err.upgradeRequired = true;
      throw err;
    }
    return data;
  }

  const localOtpChallenges = new Map();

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

  function findLocalUserByMobile(users, mobile, countryCode) {
    const { full, local } = normalizeMobileDigits(mobile, countryCode);
    if (!local || local.length < 7) return null;
    return users.find(u => {
      const uNorm = normalizeMobileDigits(u.mobile, u.countryCode || '+91');
      return uNorm.local === local || (full && uNorm.full === full);
    }) || null;
  }

  function getLocalSessionUid() {
    try { return localStorage.getItem(SESSION_KEY) || ''; } catch (e) { return ''; }
  }
  function setLocalSessionUid(uid) {
    try { if (uid) localStorage.setItem(SESSION_KEY, uid); else localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  function summarizeLocalDevice() {
    const s = String((global.navigator && global.navigator.userAgent) || '');
    let browser = 'Browser';
    if (/Edg\//i.test(s)) browser = 'Edge';
    else if (/Chrome\//i.test(s) && !/Chromium/i.test(s)) browser = 'Chrome';
    else if (/Safari\//i.test(s) && !/Chrome/i.test(s)) browser = 'Safari';
    else if (/Firefox\//i.test(s)) browser = 'Firefox';
    let os = '';
    if (/Android/i.test(s)) os = 'Android';
    else if (/iPhone|iPad/i.test(s)) os = 'iOS';
    else if (/Windows/i.test(s)) os = 'Windows';
    else if (/Mac OS X/i.test(s)) os = 'macOS';
    else if (/Linux/i.test(s)) os = 'Linux';
    return os ? `${browser} · ${os}` : browser;
  }

  function pushLocalLog(arr, item, maxLen) {
    arr.unshift(item);
    if (arr.length > maxLen) arr.length = maxLen;
  }

  function recordLocalSuccessLogin(db, user, method) {
    if (!Array.isArray(db.loginLogs)) db.loginLogs = [];
    const now = new Date().toISOString();
    user.lastLoginAt = now;
    user.lastLoginMethod = method;
    user.loginCount = (user.loginCount || 0) + 1;
    const fullName = (user.profile && user.profile.full_name) || user.username;
    pushLocalLog(db.loginLogs, {
      id: 'lgn_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      userId: user.id,
      name: fullName,
      username: user.username,
      email: user.email,
      mobile: user.mobile,
      role: user.role,
      method,
      outcome: 'success',
      userStatus: user.status,
      device: summarizeLocalDevice(),
      time: now
    }, 300);
    pushLocalLog(db.activityLog, {
      id: 'act_' + Date.now(),
      text: user.role === 'super_admin'
        ? `Super Admin signed in via ${method}.`
        : `${fullName} logged in via ${method}.`,
      time: now
    }, 100);
  }

  function recordLocalBlockedLogin(db, user, method) {
    if (!Array.isArray(db.loginLogs)) db.loginLogs = [];
    const now = new Date().toISOString();
    const fullName = (user.profile && user.profile.full_name) || user.username;
    pushLocalLog(db.loginLogs, {
      id: 'lgn_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      userId: user.id,
      name: fullName,
      username: user.username,
      email: user.email,
      mobile: user.mobile,
      role: user.role,
      method,
      outcome: 'blocked',
      userStatus: user.status,
      device: summarizeLocalDevice(),
      time: now
    }, 300);
  }

  function upsertLocalAuthLead(db, { name, email, mobile, countryCode, source }) {
    if (!Array.isArray(db.authLeads)) db.authLeads = [];
    if (!Array.isArray(db.loginLogs)) db.loginLogs = [];
    const now = new Date().toISOString();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    const norm = normalizeMobileDigits(mobile, countryCode || '+91');
    const cleanMobile = norm.local || String(mobile || '').trim();
    const cc = String(countryCode || '+91').trim();
    let lead = db.authLeads.find(l => {
      if (cleanEmail && l.email && l.email.toLowerCase() === cleanEmail) return true;
      if (cleanMobile && l.mobile) {
        return normalizeMobileDigits(l.mobile, l.countryCode || '+91').local === cleanMobile;
      }
      return false;
    });
    if (lead) {
      lead.attemptsCount = (lead.attemptsCount || 1) + 1;
      lead.lastSeenAt = now;
      lead.source = source;
      if (cleanName && !lead.name) lead.name = cleanName;
      if (cleanEmail && !lead.email) lead.email = cleanEmail;
      if (cleanMobile && !lead.mobile) lead.mobile = cleanMobile;
    } else {
      lead = {
        id: 'lead_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: cleanName,
        email: cleanEmail,
        mobile: cleanMobile,
        countryCode: cc,
        source,
        status: 'incomplete',
        convertedUserId: null,
        attemptsCount: 1,
        firstSeenAt: now,
        lastSeenAt: now
      };
      pushLocalLog(db.authLeads, lead, 300);
    }
    const displayIdent = cleanName || cleanEmail || (cleanMobile ? `${cc} ${cleanMobile}` : 'Visitor');
    pushLocalLog(db.loginLogs, {
      id: 'lgn_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      userId: null,
      leadId: lead.id,
      name: displayIdent,
      username: '',
      email: cleanEmail,
      mobile: cleanMobile ? `${cc} ${cleanMobile}` : '',
      role: 'lead',
      method: source,
      outcome: 'lead_unregistered',
      userStatus: 'unregistered',
      device: summarizeLocalDevice(),
      time: now
    }, 300);
    pushLocalLog(db.activityLog, {
      id: 'act_' + Date.now(),
      text: `${displayIdent} tried ${source} login (incomplete registration lead).`,
      time: now
    }, 100);
  }

  function markLocalLeadsConverted(db, { email, mobile, countryCode, userId }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const norm = normalizeMobileDigits(mobile, countryCode || '+91');
    const now = new Date().toISOString();
    for (const l of db.authLeads || []) {
      const emailMatch = cleanEmail && l.email && l.email.toLowerCase() === cleanEmail;
      const mobMatch = norm.local && l.mobile && normalizeMobileDigits(l.mobile, l.countryCode || '+91').local === norm.local;
      if (emailMatch || mobMatch) {
        l.status = 'converted';
        l.convertedUserId = userId;
        l.convertedAt = now;
      }
    }
  }

  function buildLocalAnalytics(db, members) {
    const nowMs = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const loginLogs = db.loginLogs || [];
    const authLeads = db.authLeads || [];
    const memberSuccessLogins = loginLogs.filter(l => l.outcome === 'success' && l.role !== 'super_admin');
    const logins24h = memberSuccessLogins.filter(l => (nowMs - new Date(l.time).getTime()) <= dayMs).length;
    const avgCompletionPct = members.length
      ? Math.round(members.reduce((sum, u) => sum + Number((u.profile && u.profile.completionPct) || 0), 0) / members.length)
      : 0;
    const planCounts = { Basic: 0, Premium: 0, Assisted: 0 };
    const verificationCounts = { pending: 0, verified: 0, rejected: 0 };
    const cityCounts = new Map();
    for (const m of members) {
      const pl = ['Premium', 'Assisted'].includes(m.membershipPlan) ? m.membershipPlan : 'Basic';
      planCounts[pl]++;
      const vf = ['verified', 'rejected'].includes(m.verificationStatus) ? m.verificationStatus : 'pending';
      verificationCounts[vf]++;
      const city = String((m.profile && m.profile.city) || '').trim();
      if (city) cityCounts.set(city, (cityCounts.get(city) || 0) + 1);
    }
    const loginMethods = { Password: 0, 'Mobile OTP': 0, 'Email OTP': 0, Google: 0 };
    for (const l of memberSuccessLogins) {
      if (loginMethods[l.method] !== undefined) loginMethods[l.method]++;
    }
    const topCities = [...cityCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([city, count]) => ({ city, count }));
    const dailySeries = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(nowMs - i * dayMs);
      const key = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString('en-US', { weekday: 'short' });
      const registrations = members.filter(u => String(u.createdAt || '').slice(0, 10) === key).length;
      const logins = memberSuccessLogins.filter(l => String(l.time || '').slice(0, 10) === key).length;
      const leads = authLeads.filter(l => String(l.lastSeenAt || l.firstSeenAt || '').slice(0, 10) === key).length;
      dailySeries.push({ date: key, label, registrations, logins, leads });
    }
    return {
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
      pendingMembershipRequests: (db.membershipRequests || []).filter(r => r.status === 'pending').length,
      totalLogins: memberSuccessLogins.length,
      logins24h,
      uniqueLoggedInUsers: members.filter(u => (u.loginCount || 0) > 0).length,
      totalLeads: authLeads.length,
      incompleteLeads: authLeads.filter(l => l.status !== 'converted').length,
      avgCompletionPct,
      planCounts,
      verificationCounts,
      loginMethods,
      topCities,
      dailySeries
    };
  }

  const TS_API = {
    escapeHtml,
    STORAGE_KEY,
    async getMode() { return detectMode(); },
    async getHealthInfo() { await detectMode(); return healthInfo; },
    async resolveUploadUrl(ref) {
      if (!ref) return '';
      if (ref.startsWith('idb:')) {
        const dataUrl = await getUploadFromBrowser(ref);
        return dataUrl ? dataUrlToBlobUrl(dataUrl) : '';
      }
      if (ref.startsWith('data:')) return dataUrlToBlobUrl(ref);
      return ref;
    },

    async getPublicConfig() {
      if (await detectMode() === 'server') return apiReq('GET', '/api/public/config');
      const db = await ensureLocalDb();
      const approvedPartners = db.partnerships.filter(p => p.status === 'approved');
      return {
        ok: true, settings: db.settings, approvedPartners,
        stats: { verifiedProfiles: db.users.filter(u => u.role === 'user' && u.status === 'active').length, approvedPartners: approvedPartners.length }
      };
    },

    async getFeaturedProfiles(filters = {}) {
      if (await detectMode() === 'server') {
        const qs = new URLSearchParams(filters).toString();
        return apiReq('GET', '/api/public/featured-profiles' + (qs ? '?' + qs : ''));
      }
      const db = await ensureLocalDb();
      const viewer = db.users.find(x => x.id === getLocalSessionUid()) || null;
      const enforcedGender = getPreferredTargetGender(viewer);
      const gender = enforcedGender || filters.gender || 'all';
      const religion = filters.religion || '';
      const marital = (filters.marital_status || '').trim().toLowerCase();
      const q = (filters.q || '').trim().toLowerCase();
      const city = (filters.city || '').trim().toLowerCase();
      const minAge = Number(filters.minAge || 18);
      const maxAge = Number(filters.maxAge || 65);
      const profiles = db.users
        .filter(u => u.role === 'user' && u.status === 'active')
        .map(sanitizePublicProfile)
        .filter(p => gender === 'all' || p.profile_for === gender)
        .filter(p => !religion || religion === 'Any' || p.religion === religion)
        .filter(p => !marital || marital === 'any' || p.marital_status.toLowerCase() === marital)
        .filter(p => !city || city === 'all' || p.city.toLowerCase().includes(city) || p.state.toLowerCase().includes(city))
        .filter(p => !q || [p.firstName, p.city, p.community, p.caste, p.education, p.occupation, p.about].join(' ').toLowerCase().includes(q))
        .filter(p => p.age >= minAge && p.age <= maxAge)
        .sort((a, b) => planTierRank(b.membershipPlan) - planTierRank(a.membershipPlan));
      return { ok: true, profiles };
    },

    async register(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/auth/register', payload);
      if (payload.website) throw new Error('Spam check triggered.');
      const db = await ensureLocalDb();
      const email = String(payload.email || '').trim().toLowerCase();
      const username = String(payload.username || '').trim();
      const password = String(payload.password || '');
      const full_name = String(payload.full_name || '').trim();
      if (!email || !username || password.length < 8 || !full_name) {
        throw new Error('Please complete all required registration fields.');
      }
      if (db.users.some(u => u.email.toLowerCase() === email || u.username.toLowerCase() === username.toLowerCase())) {
        throw new Error('Email or username is already registered.');
      }
      const now = new Date().toISOString();
      const reqAppr = db.settings.requireAdminApproval !== false;
      const defaultPhoto = payload.profile_for === 'groom' ? 'assets/images/real/groom-4.jpg' : 'assets/images/real/bride-2.jpg';
      const idDocUrl = payload.id_document_data ? await saveUploadToBrowser(payload.id_document_data, 'iddoc') : '';
      const biodataDocUrl = payload.biodata_document_data ? await saveUploadToBrowser(payload.biodata_document_data, 'biodata') : '';
      const profile = {
        profile_for: payload.profile_for === 'groom' ? 'groom' : 'bride',
        created_by: String(payload.created_by || 'Self'),
        full_name,
        dob: String(payload.dob || ''),
        height: String(payload.height || ''),
        marital_status: String(payload.marital_status || ''),
        mother_tongue: String(payload.mother_tongue || ''),
        diet: String(payload.diet || ''),
        complexion: String(payload.complexion || ''),
        city: String(payload.city || ''),
        state: String(payload.state || ''),
        country: String(payload.country || 'India'),
        about: String(payload.about || ''),
        religion: String(payload.religion || ''),
        caste: String(payload.caste || ''),
        sub_caste: String(payload.sub_caste || ''),
        community: String(payload.community || ''),
        gotra: String(payload.gotra || ''),
        rashi: String(payload.rashi || ''),
        manglik: String(payload.manglik || ''),
        education: String(payload.education || ''),
        degree: String(payload.degree || ''),
        occupation: String(payload.occupation || ''),
        company: String(payload.company || ''),
        income: String(payload.income || ''),
        work_location: String(payload.work_location || ''),
        father_name: String(payload.father_name || ''),
        father_occupation: String(payload.father_occupation || ''),
        mother_name: String(payload.mother_name || ''),
        mother_occupation: String(payload.mother_occupation || ''),
        brothers: String(payload.brothers || '0'),
        sisters: String(payload.sisters || '0'),
        family_type: String(payload.family_type || ''),
        native_place: String(payload.native_place || ''),
        profile_photo: payload.profile_photo_data || defaultPhoto,
        photos: Array.isArray(payload.photos_data) ? payload.photos_data.slice(0, 5) : [],
        id_type: String(payload.id_type || ''),
        id_document_name: String(payload.id_document_name || ''),
        id_document_url: idDocUrl,
        biodata_source: String(payload.biodata_source || 'manual'),
        biodata_document_name: String(payload.biodata_document_name || ''),
        biodata_document_url: biodataDocUrl
      };
      profile.completionPct = calcCompletion(profile);
      const newUser = {
        id: 'usr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        username,
        email,
        countryCode: String(payload.country_code || '+91'),
        mobile: String(payload.mobile || ''),
        role: 'user',
        status: reqAppr ? 'pending' : 'active',
        verificationStatus: reqAppr ? 'pending' : 'verified',
        membershipPlan: 'Basic',
        passwordHash: await simpleHash(password),
        registeredVia: String(payload.via || payload.biodata_source || 'manual'),
        loginCount: 0,
        lastLoginAt: null,
        lastLoginMethod: '',
        adminNotes: '',
        createdAt: now,
        updatedAt: now,
        profile
      };
      db.users.unshift(newUser);
      markLocalLeadsConverted(db, { email, mobile: newUser.mobile, countryCode: newUser.countryCode, userId: newUser.id });
      pushLocalLog(db.activityLog, { id: 'act_' + Date.now(), text: `${full_name} (${profile.profile_for}) registered — status: ${newUser.status}.`, time: now }, 100);
      saveLocalDb(db);
      return { ok: true, user: newUser };
    },

    async login(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/auth/login', payload);
      const db = await ensureLocalDb();
      const loginId = String(payload.login || '').trim().toLowerCase();
      const u = db.users.find(x => x.email.toLowerCase() === loginId || x.username.toLowerCase() === loginId);
      const pwHash = await simpleHash(payload.password || '');
      if (!u || u.passwordHash !== pwHash) throw new Error('Invalid email/username or password.');
      if (payload.role === 'admin' && u.role !== 'super_admin') throw new Error('Super Admin access is restricted to authorised administrators.');
      if (u.status === 'deactivated') {
        recordLocalBlockedLogin(db, u, 'Password');
        saveLocalDb(db);
        throw new Error('Your account has been deactivated.');
      }
      recordLocalSuccessLogin(db, u, 'Password');
      saveLocalDb(db);
      setLocalSessionUid(u.id);
      return { ok: true, user: u };
    },

    async requestOtp(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/auth/request-otp', payload);
      const db = await ensureLocalDb();
      const channel = payload.channel === 'email' ? 'email' : 'mobile';
      const countryCode = String(payload.countryCode || '+91').trim();
      let u = null;
      let maskedTarget = '';
      let prefill = {};
      if (channel === 'email') {
        const email = String(payload.email || '').trim().toLowerCase();
        if (!email || !email.includes('@')) throw new Error('Please enter a valid email address.');
        u = db.users.find(x => x.email.toLowerCase() === email) || null;
        maskedTarget = email;
        prefill = { email };
        if (!u) {
          upsertLocalAuthLead(db, { email, source: 'Email OTP' });
          saveLocalDb(db);
          const err = new Error('No member profile found for this email. Create a free profile to continue.');
          err.notRegistered = true;
          err.prefill = prefill;
          throw err;
        }
      } else {
        const mobileRaw = String(payload.mobile || '').trim();
        const norm = normalizeMobileDigits(mobileRaw, countryCode);
        if (!norm.local || norm.local.length < 7 || norm.local.length > 15) {
          throw new Error('Please enter a valid mobile number.');
        }
        u = findLocalUserByMobile(db.users, mobileRaw, countryCode);
        maskedTarget = `${countryCode} ${norm.local}`;
        prefill = { mobile: norm.local, countryCode };
        if (!u) {
          upsertLocalAuthLead(db, { mobile: norm.local, countryCode, source: 'Mobile OTP' });
          saveLocalDb(db);
          const err = new Error('No member profile found with this mobile number. Create a free profile to continue.');
          err.notRegistered = true;
          err.prefill = prefill;
          throw err;
        }
      }
      if (u.role === 'super_admin') throw new Error('Super Admin accounts must sign in using "Login with Password".');
      if (u.status === 'deactivated') {
        recordLocalBlockedLogin(db, u, channel === 'email' ? 'Email OTP' : 'Mobile OTP');
        saveLocalDb(db);
        throw new Error('Your account has been deactivated.');
      }
      const challengeToken = 'loc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      localOtpChallenges.set(challengeToken, { uid: u.id, channel, otp, exp: Date.now() + 5 * 60 * 1000, attemptsLeft: 5 });
      return { ok: true, channel, maskedTarget, challengeToken, expiresInSeconds: 300, demoMode: true, demoOtp: otp };
    },

    async verifyOtp(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/auth/verify-otp', payload);
      const entry = localOtpChallenges.get(String(payload.challengeToken || ''));
      if (!entry || entry.exp < Date.now() || entry.attemptsLeft <= 0) {
        localOtpChallenges.delete(String(payload.challengeToken || ''));
        throw new Error('OTP expired. Please request a new OTP.');
      }
      if (String(payload.otp || '').trim() !== entry.otp) {
        entry.attemptsLeft -= 1;
        if (entry.attemptsLeft <= 0) localOtpChallenges.delete(String(payload.challengeToken || ''));
        throw new Error(`Invalid OTP. ${Math.max(0, entry.attemptsLeft)} attempt(s) remaining.`);
      }
      localOtpChallenges.delete(String(payload.challengeToken || ''));
      const db = await ensureLocalDb();
      const u = db.users.find(x => x.id === entry.uid);
      if (!u || u.role === 'super_admin') throw new Error('Account cannot sign in via OTP.');
      const method = entry.channel === 'email' ? 'Email OTP' : 'Mobile OTP';
      if (u.status === 'deactivated') {
        recordLocalBlockedLogin(db, u, method);
        saveLocalDb(db);
        throw new Error('Your account has been deactivated.');
      }
      recordLocalSuccessLogin(db, u, method);
      saveLocalDb(db);
      setLocalSessionUid(u.id);
      return { ok: true, user: u };
    },

    async googleAuth(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/auth/google', payload);
      const email = String(payload.email || '').trim().toLowerCase();
      const name = String(payload.name || '').trim();
      if (!email || !email.includes('@')) throw new Error('Please enter a valid Google email address.');
      const db = await ensureLocalDb();
      const u = db.users.find(x => x.email.toLowerCase() === email) || null;
      if (!u) {
        upsertLocalAuthLead(db, { name, email, source: 'Google' });
        saveLocalDb(db);
        return { ok: true, registered: false, email, name };
      }
      if (u.role === 'super_admin') throw new Error('Super Admin accounts must sign in using "Login with Password".');
      if (u.status === 'deactivated') {
        recordLocalBlockedLogin(db, u, 'Google');
        saveLocalDb(db);
        throw new Error('Your account has been deactivated.');
      }
      recordLocalSuccessLogin(db, u, 'Google');
      saveLocalDb(db);
      setLocalSessionUid(u.id);
      return { ok: true, registered: true, user: u };
    },

    async logout() {
      if (await detectMode() === 'server') return apiReq('POST', '/api/auth/logout');
      setLocalSessionUid('');
      return { ok: true };
    },

    async forgotPassword(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/auth/forgot-password', payload);
      const db = await ensureLocalDb();
      const u = db.users.find(x => x.email.toLowerCase() === String(payload.email || '').trim().toLowerCase());
      if (u && payload.newPassword && payload.newPassword.length >= 8) {
        u.passwordHash = await simpleHash(payload.newPassword);
        saveLocalDb(db);
        return { ok: true, message: 'Password updated! You can now log in.' };
      }
      return { ok: true, message: 'If this email is registered, reset instructions have been prepared.' };
    },

    async getMe() {
      if (await detectMode() === 'server') return apiReq('GET', '/api/me');
      const db = await ensureLocalDb();
      const uid = getLocalSessionUid();
      const u = db.users.find(x => x.id === uid);
      if (!u) throw new Error('Not authenticated.');
      const sent = db.interests.filter(i => i.fromUserId === u.id).map(i => {
        const target = db.users.find(x => x.id === i.toUserId);
        return { ...i, target: target ? sanitizePublicProfile(target) : null };
      });
      const received = db.interests.filter(i => i.toUserId === u.id).map(i => {
        const sender = db.users.find(x => x.id === i.fromUserId);
        return { ...i, sender: sender ? sanitizePublicProfile(sender) : null };
      });
      return { ok: true, user: u, interests: { sent, received }, membership: buildLocalMembershipSummary(u, db) };
    },

    async updateMyProfile(payload) {
      if (await detectMode() === 'server') return apiReq('PUT', '/api/me/profile', payload);
      const db = await ensureLocalDb();
      const u = db.users.find(x => x.id === getLocalSessionUid());
      if (!u) throw new Error('Not authenticated.');
      const allowed = [
        'created_by', 'full_name', 'dob', 'height', 'marital_status', 'mother_tongue',
        'diet', 'complexion', 'city', 'state', 'country', 'about', 'religion', 'caste',
        'sub_caste', 'community', 'gotra', 'rashi', 'manglik', 'education', 'degree',
        'occupation', 'company', 'income', 'work_location', 'father_name', 'father_occupation',
        'mother_name', 'mother_occupation', 'brothers', 'sisters', 'family_type', 'native_place'
      ];
      for (const k of allowed) {
        if (payload[k] !== undefined) u.profile[k] = String(payload[k]);
      }
      if (payload.mobile !== undefined) u.mobile = String(payload.mobile);
      if (payload.profile_photo_data) u.profile.profile_photo = payload.profile_photo_data;
      if (Array.isArray(payload.photos_data)) {
        u.profile.photos = payload.photos_data.filter(Boolean).slice(0, 5);
      }
      u.profile.completionPct = calcCompletion(u.profile);
      u.updatedAt = new Date().toISOString();
      saveLocalDb(db);
      return { ok: true, user: u };
    },

    async changeMyPassword(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/me/password', payload);
      const db = await ensureLocalDb();
      const u = db.users.find(x => x.id === getLocalSessionUid());
      if (!u) throw new Error('Not authenticated.');
      if (u.passwordHash !== await simpleHash(payload.currentPassword || '')) throw new Error('Current password is incorrect.');
      u.passwordHash = await simpleHash(payload.newPassword);
      saveLocalDb(db);
      return { ok: true };
    },

    async getMatches(filters = {}) {
      if (await detectMode() === 'server') {
        const qs = new URLSearchParams(filters).toString();
        return apiReq('GET', '/api/matches' + (qs ? '?' + qs : ''));
      }
      const db = await ensureLocalDb();
      const me = db.users.find(x => x.id === getLocalSessionUid());
      if (!me) throw new Error('Please log in.');
      const enforcedGender = getPreferredTargetGender(me);
      const gender = enforcedGender || filters.gender || 'all';
      const religion = filters.religion || '';
      const city = String(filters.city || '').trim().toLowerCase();
      const matches = db.users
        .filter(u => u.role === 'user' && u.status === 'active' && u.id !== me.id)
        .map(u => {
          const pub = sanitizePublicProfile(u);
          pub.education_full = u.profile.education;
          pub.company = u.profile.company;
          pub.family_type = u.profile.family_type;
          pub.mother_tongue = u.profile.mother_tongue;
          if (me.membershipPlan === 'Premium' || me.membershipPlan === 'Assisted') { pub.contactUnlocked = true; pub.mobile = u.mobile; pub.email = u.email; }
          return pub;
        })
        .filter(p => (gender === 'all' || p.profile_for === gender))
        .filter(p => (!religion || religion === 'Any' || p.religion === religion))
        .filter(p => (!city || p.city.toLowerCase().includes(city) || p.state.toLowerCase().includes(city)))
        .sort((a, b) => planTierRank(b.membershipPlan) - planTierRank(a.membershipPlan));
      return { ok: true, matches };
    },

    async expressInterest(toUserId, message) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/matches/interest', { toUserId, message });
      const db = await ensureLocalDb();
      const uid = getLocalSessionUid();
      if (!uid) throw new Error('Please log in to express interest.');
      const me = db.users.find(x => x.id === uid);
      const ex = db.interests.find(i => i.fromUserId === uid && i.toUserId === toUserId);
      if (ex) return { ok: true, alreadySent: true };
      const plan = (me && me.membershipPlan) || 'Basic';
      if (plan === 'Basic' && me && me.role === 'user') {
        const sentCount = db.interests.filter(i => i.fromUserId === uid).length;
        if (sentCount >= BASIC_INTEREST_LIMIT) {
          const err = new Error(`Basic plan includes up to ${BASIC_INTEREST_LIMIT} Express Interests. Upgrade to Premium for unlimited Express Interests & messaging.`);
          err.upgradeRequired = true;
          throw err;
        }
      }
      db.interests.unshift({ id: 'int_' + Date.now(), fromUserId: uid, toUserId, message: message || 'Interested in connecting.', status: 'sent', createdAt: new Date().toISOString() });
      saveLocalDb(db);
      return { ok: true };
    },

    async getMessages(withUserId = '') {
      if (await detectMode() === 'server') {
        return apiReq('GET', '/api/messages' + (withUserId ? '?withUserId=' + encodeURIComponent(withUserId) : ''));
      }
      const db = await ensureLocalDb();
      const uid = getLocalSessionUid();
      if (!uid) throw new Error('Please log in to view messages.');
      const list = (db.messages || [])
        .filter(m => m.fromUserId === uid || m.toUserId === uid)
        .filter(m => !withUserId || m.fromUserId === withUserId || m.toUserId === withUserId)
        .map(m => {
          const peerId = m.fromUserId === uid ? m.toUserId : m.fromUserId;
          const peer = db.users.find(u => u.id === peerId);
          return { ...m, direction: m.fromUserId === uid ? 'sent' : 'received', peer: peer ? sanitizePublicProfile(peer) : null };
        });
      return { ok: true, messages: list };
    },

    async sendMessage(toUserId, text) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/messages', { toUserId, text });
      const db = await ensureLocalDb();
      const uid = getLocalSessionUid();
      const me = db.users.find(x => x.id === uid);
      if (!me) throw new Error('Please log in to send messages.');
      const plan = me.membershipPlan || 'Basic';
      if (plan !== 'Premium' && plan !== 'Assisted' && me.role !== 'super_admin') {
        const err = new Error('Direct messaging is unlocked on Premium and Assisted plans. Request an upgrade to connect directly.');
        err.upgradeRequired = true;
        throw err;
      }
      const clean = String(text || '').trim().slice(0, 1000);
      if (!clean) throw new Error('Message text cannot be empty.');
      const target = db.users.find(u => u.id === toUserId && u.role === 'user' && u.status === 'active');
      if (!target) throw new Error('Recipient profile not found or inactive.');
      const enforcedGender = getPreferredTargetGender(me);
      if (enforcedGender && target.profile?.profile_for !== enforcedGender) {
        throw new Error('You can only message profiles matching your match preferences.');
      }
      const msg = { id: 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), fromUserId: uid, toUserId, text: clean, createdAt: new Date().toISOString() };
      db.messages.unshift(msg);
      saveLocalDb(db);
      return { ok: true, message: msg };
    },

    async submitMembershipRequest(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/membership/request', payload);
      const db = await ensureLocalDb();
      const uid = getLocalSessionUid();
      const me = uid ? db.users.find(x => x.id === uid) : null;
      const plan = ['Premium', 'Assisted', 'Basic'].includes(payload.plan) ? payload.plan : 'Premium';
      const name = String(payload.name || (me && me.profile?.full_name) || '').trim();
      const phone = String(payload.phone || (me && me.mobile) || '').trim();
      const email = String(payload.email || (me && me.email) || '').trim();
      const preferredContact = String(payload.preferredContact || 'WhatsApp').trim();
      const notes = String(payload.message || '').trim();
      if (!name || !phone || !email) throw new Error('Name, phone number, and email are required.');
      const now = new Date().toISOString();
      const reqItem = {
        id: 'mreq_' + Date.now(),
        userId: me ? me.id : null,
        username: me ? me.username : '',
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
        id: 'inq_' + Date.now(),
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
      db.activityLog.unshift({ id: 'act_' + Date.now(), text: `${name} requested ${plan} membership (${preferredContact}).`, time: now });
      saveLocalDb(db);
      return { ok: true, request: reqItem };
    },

    async checkoutMembership(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/membership/checkout', payload);
      const db = await ensureLocalDb();
      const uid = getLocalSessionUid();
      const me = uid ? db.users.find(x => x.id === uid) : null;
      const plan = payload.plan === 'Assisted' ? 'Assisted' : 'Premium';
      const paymentMethod = String(payload.paymentMethod || 'UPI').trim();
      const planObj = (db.settings.plans || []).find(p => String(p.name).toLowerCase() === plan.toLowerCase());
      const amountLabel = (planObj && planObj.price) || (plan === 'Assisted' ? '₹7,999' : '₹1,999');
      const name = String(payload.name || (me && me.profile?.full_name) || '').trim();
      const phone = String(payload.phone || (me && me.mobile) || '').trim();
      const email = String(payload.email || (me && me.email) || '').trim();
      if (!name || !phone || !email) throw new Error('Name, mobile number, and email are required to complete checkout.');
      const now = new Date().toISOString();
      const paymentId = 'pay_demo_' + Math.random().toString(36).slice(2, 10);
      const canActivateNow = Boolean(me && me.role === 'user');
      const reqItem = {
        id: 'mreq_' + Date.now(),
        userId: me ? me.id : null,
        username: me ? me.username : '',
        plan,
        amount: amountLabel,
        paymentId,
        paymentMethod,
        paymentMode: 'demo',
        name, phone, email,
        preferredContact: paymentMethod,
        message: `Demo Checkout (${paymentMethod} · ${amountLabel}) — Ref: ${paymentId}`,
        status: canActivateNow ? 'approved' : 'pending',
        adminNotes: canActivateNow ? `Instant Demo Payment ${paymentId}` : `Pre-registration payment ${paymentId}`,
        createdAt: now
      };
      db.membershipRequests.unshift(reqItem);
      if (canActivateNow) {
        me.membershipPlan = plan;
        const months = plan === 'Assisted' ? 12 : 6;
        const expDate = new Date();
        expDate.setMonth(expDate.getMonth() + months);
        me.membershipExpiresAt = expDate.toISOString();
        if (plan === 'Assisted') me.relationshipManager = me.relationshipManager || 'Anjali Deshmukh · Andheri West, Mumbai Desk';
        me.updatedAt = now;
      } else {
        db.inquiries.unshift({
          id: 'inq_' + Date.now(), name, phone, email,
          subject: `Membership Checkout (${plan} · ${amountLabel})`,
          message: reqItem.message, status: 'new', adminNotes: `Linked ${reqItem.id}`, emailNotificationQueued: true, createdAt: now
        });
      }
      db.activityLog.unshift({ id: 'act_' + Date.now(), text: `${name} completed ${plan} checkout (${amountLabel} via ${paymentMethod}).`, time: now });
      saveLocalDb(db);
      return { ok: true, activated: canActivateNow, paymentId, amount: amountLabel, request: reqItem, user: canActivateNow ? me : null };
    },

    async submitInquiry(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/inquiries', payload);
      if (payload.website) throw new Error('Spam check triggered.');
      if (!payload.name || !payload.phone || !payload.email || !payload.message) {
        throw new Error('Please complete all required inquiry fields.');
      }
      const db = await ensureLocalDb();
      const now = new Date().toISOString();
      const inq = {
        id: 'inq_' + Date.now(),
        name: String(payload.name).trim(),
        phone: String(payload.phone).trim(),
        email: String(payload.email).trim(),
        subject: String(payload.subject || 'General Matrimony Inquiry').trim(),
        message: String(payload.message).trim(),
        status: 'new',
        adminNotes: '',
        emailNotificationQueued: true,
        createdAt: now
      };
      db.inquiries.unshift(inq);
      db.activityLog.unshift({ id: 'act_' + Date.now(), text: `New inquiry received from ${inq.name}.`, time: now });
      saveLocalDb(db);
      return { ok: true, inquiry: inq };
    },

    async submitPartnership(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/partnerships', payload);
      if (payload.website) throw new Error('Spam check triggered.');
      if (!payload.org_name || !payload.contact_person || !payload.email || !payload.phone || !payload.details) {
        throw new Error('Please complete all required partnership fields.');
      }
      const db = await ensureLocalDb();
      const now = new Date().toISOString();
      const prt = {
        id: 'prt_' + Date.now(),
        org_name: String(payload.org_name).trim(),
        contact_person: String(payload.contact_person).trim(),
        email: String(payload.email).trim(),
        phone: String(payload.phone).trim(),
        type: String(payload.type || 'Other').trim(),
        city: String(payload.city || '').trim(),
        url: String(payload.url || '').trim(),
        details: String(payload.details).trim(),
        status: 'pending',
        adminNotes: '',
        createdAt: now
      };
      db.partnerships.unshift(prt);
      db.activityLog.unshift({ id: 'act_' + Date.now(), text: `Partnership application submitted by ${prt.org_name}.`, time: now });
      saveLocalDb(db);
      return { ok: true, partnership: prt };
    },

    async adminGetOverview() {
      if (await detectMode() === 'server') return apiReq('GET', '/api/admin/overview');
      const db = await ensureLocalDb();
      const me = db.users.find(x => x.id === getLocalSessionUid());
      if (!me || me.role !== 'super_admin') throw new Error('Super Admin authentication required.');
      const members = db.users.filter(u => u.role === 'user');
      return {
        ok: true,
        stats: buildLocalAnalytics(db, members),
        storageInfo: { type: healthInfo.storage || 'browser', cloudConfigured: Boolean(healthInfo.cloudConfigured), isVercel: Boolean(healthInfo.isVercel) },
        users: members,
        loginLogs: (db.loginLogs || []).slice(0, 200),
        authLeads: db.authLeads || [],
        inquiries: db.inquiries,
        partnerships: db.partnerships,
        membershipRequests: db.membershipRequests || [],
        settings: db.settings,
        activityLog: db.activityLog.slice(0, 30)
      };
    },

    async adminCreateUser(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/admin/users', payload);
      const db = await ensureLocalDb();
      const email = String(payload.email || '').trim().toLowerCase();
      const full_name = String(payload.full_name || '').trim();
      const username = String(payload.username || '').trim() || (email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '_') + '_' + Math.random().toString(36).slice(2, 5)).slice(0, 20);
      const password = String(payload.password || 'Tujhi@2026');
      if (!email || !full_name) throw new Error('Full name and email are required.');
      if (password.length < 8) throw new Error('Password must be at least 8 characters.');
      if (db.users.some(u => u.email.toLowerCase() === email || u.username.toLowerCase() === username.toLowerCase())) {
        throw new Error('A member with this email or username already exists.');
      }
      const now = new Date().toISOString();
      const pf = payload.profile_for === 'groom' ? 'groom' : 'bride';
      const profile = {
        profile_for: pf,
        created_by: String(payload.created_by || 'Admin Desk'),
        full_name,
        dob: String(payload.dob || ''),
        height: String(payload.height || ''),
        marital_status: String(payload.marital_status || 'Never married'),
        mother_tongue: String(payload.mother_tongue || 'Marathi'),
        diet: String(payload.diet || ''),
        city: String(payload.city || ''),
        state: String(payload.state || ''),
        country: String(payload.country || 'India'),
        about: String(payload.about || ''),
        religion: String(payload.religion || 'Hindu'),
        caste: String(payload.caste || ''),
        education: String(payload.education || ''),
        degree: String(payload.degree || ''),
        occupation: String(payload.occupation || ''),
        profile_photo: pf === 'groom' ? 'assets/images/real/groom-4.jpg' : 'assets/images/real/bride-2.jpg',
        photos: [],
        id_type: String(payload.id_type || 'Manual Admin Verification'),
        id_document_name: '',
        id_document_url: ''
      };
      profile.completionPct = calcCompletion(profile);
      const newUser = {
        id: 'usr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        username, email,
        countryCode: String(payload.country_code || '+91'),
        mobile: String(payload.mobile || ''),
        role: 'user',
        status: ['pending', 'active', 'deactivated'].includes(payload.status) ? payload.status : 'active',
        verificationStatus: ['pending', 'verified', 'rejected'].includes(payload.verificationStatus) ? payload.verificationStatus : 'verified',
        membershipPlan: ['Basic', 'Premium', 'Assisted'].includes(payload.membershipPlan) ? payload.membershipPlan : 'Basic',
        passwordHash: await simpleHash(password),
        registeredVia: 'admin_created',
        loginCount: 0,
        lastLoginAt: null,
        lastLoginMethod: '',
        adminNotes: String(payload.adminNotes || ''),
        createdAt: now,
        updatedAt: now,
        profile
      };
      db.users.unshift(newUser);
      markLocalLeadsConverted(db, { email, mobile: newUser.mobile, countryCode: newUser.countryCode, userId: newUser.id });
      pushLocalLog(db.activityLog, { id: 'act_' + Date.now(), text: `Admin manually onboarded ${full_name} (${pf}) — status: ${newUser.status}.`, time: now }, 100);
      saveLocalDb(db);
      return { ok: true, user: newUser };
    },

    async adminBulkUsers(ids, action) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/admin/users/bulk', { ids, action });
      const db = await ensureLocalDb();
      const idSet = new Set((ids || []).map(String));
      const now = new Date().toISOString();
      let affected = 0;
      if (action === 'delete') {
        const before = db.users.length;
        db.users = db.users.filter(u => !(u.role !== 'super_admin' && idSet.has(u.id)));
        affected = before - db.users.length;
        db.interests = (db.interests || []).filter(i => !idSet.has(i.fromUserId) && !idSet.has(i.toUserId));
      } else {
        for (const u of db.users) {
          if (u.role === 'super_admin' || !idSet.has(u.id)) continue;
          if (action === 'approve') { u.status = 'active'; u.verificationStatus = 'verified'; }
          else if (action === 'activate') { u.status = 'active'; }
          else if (action === 'deactivate') { u.status = 'deactivated'; }
          u.updatedAt = now;
          affected++;
        }
      }
      pushLocalLog(db.activityLog, { id: 'act_' + Date.now(), text: `Admin ran bulk action "${action}" on ${affected} member(s).`, time: now }, 100);
      saveLocalDb(db);
      return { ok: true, affected };
    },

    async adminDeleteLead(id) {
      if (await detectMode() === 'server') return apiReq('DELETE', `/api/admin/leads/${id}`);
      const db = await ensureLocalDb();
      db.authLeads = (db.authLeads || []).filter(l => l.id !== id);
      saveLocalDb(db);
      return { ok: true };
    },

    async adminClearLoginLogs() {
      if (await detectMode() === 'server') return apiReq('DELETE', '/api/admin/login-logs');
      const db = await ensureLocalDb();
      db.loginLogs = [];
      pushLocalLog(db.activityLog, { id: 'act_' + Date.now(), text: 'Super Admin cleared login history logs.', time: new Date().toISOString() }, 100);
      saveLocalDb(db);
      return { ok: true };
    },

    async adminUpdateUser(id, patch) {
      if (await detectMode() === 'server') return apiReq('PATCH', `/api/admin/users/${id}`, patch);
      const db = await ensureLocalDb();
      const u = db.users.find(x => x.id === id && x.role !== 'super_admin');
      if (!u) throw new Error('User not found.');
      if (patch.status && ['pending', 'active', 'deactivated'].includes(patch.status)) u.status = patch.status;
      if (patch.verificationStatus && ['pending', 'verified', 'rejected'].includes(patch.verificationStatus)) u.verificationStatus = patch.verificationStatus;
      if (patch.membershipPlan) u.membershipPlan = String(patch.membershipPlan);
      if (patch.mobile !== undefined) u.mobile = String(patch.mobile);
      if (patch.email !== undefined) u.email = String(patch.email);
      if (patch.adminNotes !== undefined) u.adminNotes = String(patch.adminNotes);
      if (patch.profile && typeof patch.profile === 'object') { u.profile = { ...u.profile, ...patch.profile }; u.profile.completionPct = calcCompletion(u.profile); }
      u.updatedAt = new Date().toISOString();
      db.activityLog.unshift({
        id: 'act_' + Date.now(),
        text: `Admin updated ${(u.profile && u.profile.full_name) || u.username} (status: ${u.status}, verification: ${u.verificationStatus}).`,
        time: u.updatedAt
      });
      saveLocalDb(db);
      return { ok: true, user: u };
    },

    async adminDeleteUser(id) {
      if (await detectMode() === 'server') return apiReq('DELETE', `/api/admin/users/${id}`);
      const db = await ensureLocalDb();
      const removed = db.users.find(x => x.id === id && x.role !== 'super_admin');
      if (!removed) throw new Error('User not found.');
      db.users = db.users.filter(x => x.id !== id);
      db.interests = (db.interests || []).filter(i => i.fromUserId !== id && i.toUserId !== id);
      db.activityLog.unshift({
        id: 'act_' + Date.now(),
        text: `Admin deleted user ${(removed.profile && removed.profile.full_name) || removed.username}.`,
        time: new Date().toISOString()
      });
      saveLocalDb(db);
      return { ok: true };
    },

    async adminUpdateInquiry(id, patch) {
      if (await detectMode() === 'server') return apiReq('PATCH', `/api/admin/inquiries/${id}`, patch);
      const db = await ensureLocalDb();
      const item = db.inquiries.find(x => x.id === id);
      if (item) Object.assign(item, patch);
      saveLocalDb(db);
      return { ok: true, inquiry: item };
    },

    async adminDeleteInquiry(id) {
      if (await detectMode() === 'server') return apiReq('DELETE', `/api/admin/inquiries/${id}`);
      const db = await ensureLocalDb();
      db.inquiries = db.inquiries.filter(x => x.id !== id);
      saveLocalDb(db);
      return { ok: true };
    },

    async adminUpdatePartnership(id, patch) {
      if (await detectMode() === 'server') return apiReq('PATCH', `/api/admin/partnerships/${id}`, patch);
      const db = await ensureLocalDb();
      const item = db.partnerships.find(x => x.id === id);
      if (item) Object.assign(item, patch);
      saveLocalDb(db);
      return { ok: true, partnership: item };
    },

    async adminDeletePartnership(id) {
      if (await detectMode() === 'server') return apiReq('DELETE', `/api/admin/partnerships/${id}`);
      const db = await ensureLocalDb();
      db.partnerships = db.partnerships.filter(x => x.id !== id);
      saveLocalDb(db);
      return { ok: true };
    },

    async adminUpdateMembershipRequest(id, patch) {
      if (await detectMode() === 'server') return apiReq('PATCH', `/api/admin/membership-requests/${id}`, patch);
      const db = await ensureLocalDb();
      const reqItem = (db.membershipRequests || []).find(x => x.id === id);
      if (!reqItem) throw new Error('Membership request not found.');
      if (patch.status && ['pending', 'contacted', 'approved', 'rejected'].includes(patch.status)) reqItem.status = patch.status;
      if (patch.plan && ['Basic', 'Premium', 'Assisted'].includes(patch.plan)) reqItem.plan = patch.plan;
      if (patch.adminNotes !== undefined) reqItem.adminNotes = String(patch.adminNotes);
      reqItem.updatedAt = new Date().toISOString();
      if (reqItem.status === 'approved') {
        const targetUser = db.users.find(u =>
          (reqItem.userId && u.id === reqItem.userId) ||
          (reqItem.email && u.email.toLowerCase() === reqItem.email.toLowerCase())
        );
        if (targetUser && targetUser.role === 'user') {
          targetUser.membershipPlan = reqItem.plan;
          const months = Number(patch.validityMonths) || (reqItem.plan === 'Assisted' ? 12 : 6);
          const expDate = new Date();
          expDate.setMonth(expDate.getMonth() + months);
          targetUser.membershipExpiresAt = expDate.toISOString();
          if (reqItem.plan === 'Assisted') {
            targetUser.relationshipManager = String(patch.relationshipManager || 'Anjali Deshmukh · Mumbai Desk');
          }
          targetUser.updatedAt = new Date().toISOString();
        }
        db.activityLog.unshift({ id: 'act_' + Date.now(), text: `Admin approved ${reqItem.plan} plan for ${reqItem.name}.`, time: new Date().toISOString() });
      }
      saveLocalDb(db);
      return { ok: true, request: reqItem };
    },

    async adminDeleteMembershipRequest(id) {
      if (await detectMode() === 'server') return apiReq('DELETE', `/api/admin/membership-requests/${id}`);
      const db = await ensureLocalDb();
      db.membershipRequests = (db.membershipRequests || []).filter(x => x.id !== id);
      saveLocalDb(db);
      return { ok: true };
    },

    async adminSaveSettings(patch) {
      if (await detectMode() === 'server') return apiReq('PUT', '/api/admin/settings', patch);
      const db = await ensureLocalDb();
      Object.assign(db.settings, patch);
      saveLocalDb(db);
      return { ok: true, settings: db.settings };
    }
  };

  global.TS_API = TS_API;
})(window);
