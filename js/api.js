/* =========================================================
   Tuzhi Saath — Unified API & Local Persistence Layer
   Uses Node.js REST API (/api/*) when server.js is running,
   with seamless localStorage fallback for static preview.
   ========================================================= */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'ts_local_db_v4';
  const SESSION_KEY = 'ts_local_session_v4';
  let detectedMode = null; // 'server' | 'local'
  let modePromise = null;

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
        return 'local';
      }
      try {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 700);
        const r = await fetch('/api/health', { signal: ctrl.signal });
        clearTimeout(tid);
        detectedMode = r.ok ? 'server' : 'local';
      } catch (e) {
        detectedMode = 'local';
      }
      return detectedMode;
    })();
    return modePromise;
  }

  async function ensureLocalDb() {
    let raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) {}
    if (raw) {
      try { return JSON.parse(raw); } catch (e) {}
    }
    const adminHash = await simpleHash('Admin@Tuzhi2026');
    const memberHash = await simpleHash('Member@2026');
    const now = new Date().toISOString();
    const db = {
      users: [
        {
          id: 'usr_admin_1', username: 'superadmin', email: 'admin@tujhisaath.com', mobile: '9823045120',
          role: 'super_admin', status: 'active', verificationStatus: 'verified', membershipPlan: 'Concierge',
          passwordHash: adminHash, createdAt: now, updatedAt: now,
          profile: { profile_for: 'admin', created_by: 'System', full_name: 'Tuzhi Saath Administrator', city: 'Mumbai', state: 'Maharashtra', country: 'India', profile_photo: 'assets/logo.png', completionPct: 100 }
        },
        {
          id: 'usr_bride_1', username: 'ananya_d', email: 'ananya@tujhisaath.com', mobile: '9822011223',
          role: 'user', status: 'active', verificationStatus: 'verified', membershipPlan: 'Premium',
          passwordHash: memberHash, createdAt: '2026-10-12T09:15:00.000Z', updatedAt: now,
          profile: {
            profile_for: 'bride', created_by: 'Parent', full_name: 'Ananya Deshmukh', dob: '1999-05-14',
            height: '5\' 4"', marital_status: 'Never married', mother_tongue: 'Marathi', diet: 'Vegetarian',
            complexion: 'Fair', city: 'Pune', state: 'Maharashtra', country: 'India',
            about: 'Warm, family-oriented brand strategist who enjoys classical music, travel, and cultural traditions.',
            religion: 'Hindu', caste: 'Maratha', sub_caste: '96 Kuli', community: 'Maratha', gotra: 'Kashyap', rashi: 'Vrishabh', manglik: 'No',
            education: 'Post Graduate', degree: 'MBA Marketing (Pune University)', occupation: 'Private job', company: 'Crestwell Brand Advisory',
            income: '10–20 LPA', work_location: 'Pune', father_name: 'Rajesh Deshmukh', father_occupation: 'Senior Bank Manager',
            mother_name: 'Sunita Deshmukh', mother_occupation: 'School Principal', brothers: '1', sisters: '0', family_type: 'Nuclear', native_place: 'Satara',
            profile_photo: 'assets/images/real/bride-2.jpg', photos: ['assets/images/real/couple-outdoors.jpg'], id_type: 'Aadhaar Card', id_document_name: 'aadhaar_verified.pdf',
            completionPct: 96
          }
        },
        {
          id: 'usr_groom_1', username: 'aarav_k', email: 'aarav@tujhisaath.com', mobile: '9822033445',
          role: 'user', status: 'active', verificationStatus: 'verified', membershipPlan: 'Assisted',
          passwordHash: memberHash, createdAt: '2026-10-18T11:30:00.000Z', updatedAt: now,
          profile: {
            profile_for: 'groom', created_by: 'Self', full_name: 'Aarav Kulkarni', dob: '1997-08-22',
            height: '5\' 10"', marital_status: 'Never married', mother_tongue: 'Marathi', diet: 'Vegetarian',
            complexion: 'Wheatish', city: 'Mumbai', state: 'Maharashtra', country: 'India',
            about: 'Principal cloud architect valuing honesty, family bonds, and balanced modern living.',
            religion: 'Hindu', caste: 'Brahmin', sub_caste: 'Deshastha', community: 'Brahmin', gotra: 'Bharadwaj', rashi: 'Simha', manglik: 'No',
            education: 'Graduate', degree: 'B.E. Computer Engineering (VJTI)', occupation: 'Engineer', company: 'FinCloud Systems India',
            income: '20+ LPA', work_location: 'Mumbai', father_name: 'Prakash Kulkarni', father_occupation: 'Chartered Accountant',
            mother_name: 'Meena Kulkarni', mother_occupation: 'Homemaker', brothers: '0', sisters: '1', family_type: 'Nuclear', native_place: 'Pune',
            profile_photo: 'assets/images/real/groom-4.jpg', photos: [], id_type: 'Passport', id_document_name: 'passport_verified.jpg',
            completionPct: 96
          }
        },
        {
          id: 'usr_bride_2', username: 'sayali_j', email: 'sayali@tujhisaath.com', mobile: '9822055667',
          role: 'user', status: 'active', verificationStatus: 'verified', membershipPlan: 'Premium',
          passwordHash: memberHash, createdAt: '2026-11-02T14:20:00.000Z', updatedAt: now,
          profile: {
            profile_for: 'bride', created_by: 'Parent', full_name: 'Sayali Joshi', dob: '2000-02-19',
            height: '5\' 3"', marital_status: 'Never married', mother_tongue: 'Marathi', diet: 'Vegetarian',
            complexion: 'Fair', city: 'Nashik', state: 'Maharashtra', country: 'India',
            about: 'Clinical pharmacist passionate about healthcare innovation, painting, and spending weekends with family.',
            religion: 'Hindu', caste: 'Brahmin', sub_caste: 'Kokanastha', community: 'Brahmin', gotra: 'Atri', rashi: 'Mithun', manglik: 'No',
            education: 'Post Graduate', degree: 'M.Pharm Clinical Research', occupation: 'Doctor', company: 'Sahyadri Clinical Labs',
            income: '6–10 LPA', work_location: 'Nashik', father_name: 'Vilas Joshi', father_occupation: 'Architect',
            mother_name: 'Anjali Joshi', mother_occupation: 'Professor', brothers: '1', sisters: '0', family_type: 'Joint', native_place: 'Ratnagiri',
            profile_photo: 'assets/images/real/bride-1.jpg', photos: [], id_type: 'Aadhaar Card', id_document_name: 'aadhaar_sayali.pdf',
            completionPct: 96
          }
        },
        {
          id: 'usr_groom_2', username: 'siddharth_p', email: 'siddharth@tujhisaath.com', mobile: '9822077889',
          role: 'user', status: 'active', verificationStatus: 'verified', membershipPlan: 'Premium',
          passwordHash: memberHash, createdAt: '2026-11-10T10:00:00.000Z', updatedAt: now,
          profile: {
            profile_for: 'groom', created_by: 'Self', full_name: 'Siddharth Patil', dob: '1996-11-04',
            height: '5\' 11"', marital_status: 'Never married', mother_tongue: 'Marathi', diet: 'Eggetarian',
            complexion: 'Wheatish', city: 'Kolhapur', state: 'Maharashtra', country: 'India',
            about: 'Chartered Accountant managing corporate finance; grounded, fitness enthusiast, looking for an understanding life partner.',
            religion: 'Hindu', caste: 'Maratha', sub_caste: 'Deshmukh', community: 'Maratha', gotra: 'Vashistha', rashi: 'Kanya', manglik: 'No',
            education: 'Professional (CA / CS / MBBS / LLB)', degree: 'Chartered Accountant (ICAI)', occupation: 'Self-employed / Professional', company: 'Patil & Associates CA',
            income: '20+ LPA', work_location: 'Pune', father_name: 'Sanjay Patil', father_occupation: 'Agri-Business Owner',
            mother_name: 'Kavita Patil', mother_occupation: 'Homemaker', brothers: '0', sisters: '2', family_type: 'Joint', native_place: 'Kolhapur',
            profile_photo: 'assets/images/real/groom-2.jpg', photos: [], id_type: 'PAN Card', id_document_name: 'pan_siddharth.jpg',
            completionPct: 96
          }
        },
        {
          id: 'usr_bride_3', username: 'meera_k', email: 'meera@tujhisaath.com', mobile: '9822088112',
          role: 'user', status: 'active', verificationStatus: 'verified', membershipPlan: 'Assisted',
          passwordHash: memberHash, createdAt: '2026-11-12T09:30:00.000Z', updatedAt: now,
          profile: {
            profile_for: 'bride', created_by: 'Parent', full_name: 'Meera Nair', dob: '1999-09-12',
            height: '5\' 5"', marital_status: 'Never married', mother_tongue: 'Marathi', diet: 'Vegetarian',
            complexion: 'Fair', city: 'Mumbai', state: 'Maharashtra', country: 'India',
            about: 'Lead Product Designer from IDC IIT Bombay, classical Bharatanatyam dancer who values warmth, humour, and mutual respect.',
            religion: 'Hindu', caste: 'Brahmin', sub_caste: 'Saraswat', community: 'Goud Saraswat', gotra: 'Kaushik', rashi: 'Tula', manglik: 'No',
            education: 'Post Graduate', degree: 'M.Des (IIT Bombay)', occupation: 'Private job', company: 'Studio Kalakaar Digital',
            income: '20+ LPA', work_location: 'Mumbai', father_name: 'Suresh Nair', father_occupation: 'Marine Chief Engineer',
            mother_name: 'Lakshmi Nair', mother_occupation: 'Classical Vocalist', brothers: '0', sisters: '1', family_type: 'Nuclear', native_place: 'Thane',
            profile_photo: 'assets/images/real/bride-royal-2.jpg', photos: ['assets/images/real/couple-rose-petals.jpg'], id_type: 'Passport', id_document_name: 'passport_meera.jpg',
            completionPct: 96
          }
        },
        {
          id: 'usr_groom_3', username: 'kabir_d', email: 'kabir@tujhisaath.com', mobile: '9822088223',
          role: 'user', status: 'active', verificationStatus: 'verified', membershipPlan: 'Assisted',
          passwordHash: memberHash, createdAt: '2026-11-15T11:45:00.000Z', updatedAt: now,
          profile: {
            profile_for: 'groom', created_by: 'Self', full_name: 'Kabir Deshpande', dob: '1995-07-08',
            height: '6\' 0"', marital_status: 'Never married', mother_tongue: 'Marathi', diet: 'Vegetarian',
            complexion: 'Fair', city: 'Mumbai', state: 'Maharashtra', country: 'India',
            about: 'Vice President in Renewable Infrastructure Finance in BKC Mumbai. Enjoys trekking in Sahyadris, reading history, and quiet family dinners.',
            religion: 'Hindu', caste: 'Brahmin', sub_caste: 'Deshastha', community: 'Deshastha Brahmin', gotra: 'Jamadagni', rashi: 'Vrishchik', manglik: 'No',
            education: 'Post Graduate', degree: 'MBA Finance (IIM Kozhikode)', occupation: 'Private job', company: 'SuryaGreen Capital BKC',
            income: '20+ LPA', work_location: 'Mumbai', father_name: 'Arvind Deshpande', father_occupation: 'Retd. Chief Engineer',
            mother_name: 'Pallavi Deshpande', mother_occupation: 'Pediatrician', brothers: '1', sisters: '0', family_type: 'Nuclear', native_place: 'Pune',
            profile_photo: 'assets/images/real/groom-royal-1.jpg', photos: [], id_type: 'PAN Card', id_document_name: 'pan_kabir.pdf',
            completionPct: 96
          }
        },
        {
          id: 'usr_bride_4', username: 'rhea_s', email: 'rhea@tujhisaath.com', mobile: '9822088334',
          role: 'user', status: 'active', verificationStatus: 'verified', membershipPlan: 'Premium',
          passwordHash: memberHash, createdAt: '2026-11-20T14:15:00.000Z', updatedAt: now,
          profile: {
            profile_for: 'bride', created_by: 'Parent', full_name: 'Rhea Sawant', dob: '2000-11-27',
            height: '5\' 6"', marital_status: 'Never married', mother_tongue: 'Marathi', diet: 'Non-vegetarian',
            complexion: 'Wheatish', city: 'Mumbai', state: 'Maharashtra', country: 'India',
            about: 'MDS Pediatric Dentist running a boutique clinic in Bandra. Cheerful, empathetic, and closely bonded with both traditional and modern values.',
            religion: 'Hindu', caste: 'Maratha', sub_caste: '96 Kuli', community: 'Maratha', gotra: 'Bharadwaj', rashi: 'Dhanu', manglik: 'No',
            education: 'Doctorate', degree: 'MDS Pediatric Dentistry', occupation: 'Doctor', company: 'SmileCraft Bandra Clinic',
            income: '10–20 LPA', work_location: 'Mumbai', father_name: 'Milind Sawant', father_occupation: 'Orthopedic Surgeon',
            mother_name: 'Dr. Rohini Sawant', mother_occupation: 'Gynecologist', brothers: '1', sisters: '0', family_type: 'Nuclear', native_place: 'Sindhudurg',
            profile_photo: 'assets/images/real/bride-royal-1.jpg', photos: [], id_type: 'Aadhaar Card', id_document_name: 'aadhaar_rhea.pdf',
            completionPct: 96
          }
        },
        {
          id: 'usr_groom_4', username: 'vikram_g', email: 'vikram@tujhisaath.com', mobile: '9822088445',
          role: 'user', status: 'active', verificationStatus: 'verified', membershipPlan: 'Premium',
          passwordHash: memberHash, createdAt: '2026-11-24T16:10:00.000Z', updatedAt: now,
          profile: {
            profile_for: 'groom', created_by: 'Self', full_name: 'Vikramaditya Gokhale', dob: '1997-04-03',
            height: '5\' 10"', marital_status: 'Never married', mother_tongue: 'Marathi', diet: 'Vegetarian',
            complexion: 'Wheatish', city: 'Pune', state: 'Maharashtra', country: 'India',
            about: 'Technology entrepreneur & Aerospace AI systems architect. Looking for an educated, grounded partner with a warm outlook toward family.',
            religion: 'Hindu', caste: 'Brahmin', sub_caste: 'Kokanastha', community: 'Chitpavan Brahmin', gotra: 'Gargya', rashi: 'Makar', manglik: 'No',
            education: 'Post Graduate', degree: 'M.Tech AI & Robotics (IISc)', occupation: 'Business owner', company: 'AeroSense Labs India',
            income: '20+ LPA', work_location: 'Pune', father_name: 'Madhav Gokhale', father_occupation: 'Industrialist',
            mother_name: 'Vasudha Gokhale', mother_occupation: 'Interior Designer', brothers: '0', sisters: '1', family_type: 'Joint', native_place: 'Ratnagiri',
            profile_photo: 'assets/images/real/groom-royal-2.jpg', photos: [], id_type: 'Passport', id_document_name: 'passport_vikram.jpg',
            completionPct: 96
          }
        },
        {
          id: 'usr_groom_pending', username: 'rohan_more', email: 'rohan.pending@tujhisaath.com', mobile: '9822099110',
          role: 'user', status: 'pending', verificationStatus: 'pending', membershipPlan: 'Basic',
          passwordHash: memberHash, createdAt: '2026-12-06T16:40:00.000Z', updatedAt: now,
          profile: {
            profile_for: 'groom', created_by: 'Sibling', full_name: 'Rohan More', dob: '1998-03-11',
            height: '5\' 9"', marital_status: 'Never married', mother_tongue: 'Marathi', diet: 'Non-vegetarian',
            complexion: 'Wheatish', city: 'Thane', state: 'Maharashtra', country: 'India',
            about: 'Civil engineer working on metro infrastructure projects; warm-hearted and family focused.',
            religion: 'Hindu', caste: 'Kunbi', sub_caste: 'Maratha Kunbi', community: 'Maratha', gotra: 'Gautam', rashi: 'Meen', manglik: 'Don\'t know',
            education: 'Graduate', degree: 'B.Tech Civil Engineering', occupation: 'Government job', company: 'MMR Infrastructure Dept',
            income: '10–20 LPA', work_location: 'Thane', father_name: 'Mahesh More', father_occupation: 'Retired Officer',
            mother_name: 'Vandana More', mother_occupation: 'Homemaker', brothers: '1', sisters: '1', family_type: 'Nuclear', native_place: 'Raigad',
            profile_photo: 'assets/images/real/groom-3.jpg', photos: [], id_type: 'Aadhaar Card', id_document_name: 'aadhaar_rohan_pending.jpg',
            completionPct: 96
          }
        }
      ],
      interests: [
        { id: 'int_1', fromUserId: 'usr_groom_1', toUserId: 'usr_bride_1', message: 'Namaste, our families share similar values and we would love to connect.', status: 'sent', createdAt: '2026-12-05T10:12:00.000Z' }
      ],
      inquiries: [
        { id: 'inq_1', name: 'Shubhangi Kulkarni', phone: '+91 98231 55410', email: 'shubhangi.k@example.com', subject: 'Assisted Plan Guidance', message: 'Looking for assisted matchmaking options for my daughter based in Pune.', status: 'new', adminNotes: '', emailNotificationQueued: true, createdAt: '2026-12-06T08:45:00.000Z' },
        { id: 'inq_2', name: 'Prashant Sawant', phone: '+91 97650 11892', email: 'prashant.s@example.com', subject: 'Document Verification Query', message: 'Can I upload a masked Aadhaar copy during profile registration?', status: 'resolved', adminNotes: 'Replied via WhatsApp.', emailNotificationQueued: true, createdAt: '2026-12-04T14:20:00.000Z' }
      ],
      partnerships: [
        { id: 'prt_1', org_name: 'Sahyadri Samaj Mandal', contact_person: 'Milind Deshpande', email: 'connect@sahyadrimandal.org', phone: '+91 98230 77812', type: 'Community / Samaj Mandal', city: 'Pune', url: 'https://sahyadrimandal.example.org', details: 'Community welfare body organizing annual Vadhu-Var Melava events across Pune district.', status: 'approved', adminNotes: 'Verified community partner.', createdAt: '2026-11-18T12:00:00.000Z' },
        { id: 'prt_2', org_name: 'Mangalam Vivaah Kendra', contact_person: 'Neha Patwardhan', email: 'neha@mangalamkendra.in', phone: '+91 98901 66234', type: 'Marriage Bureau', city: 'Nashik', url: 'https://mangalamkendra.example.in', details: 'Regional marriage bureau seeking referral integration for 300+ verified North Maharashtra families.', status: 'pending', adminNotes: '', createdAt: '2026-12-06T11:25:00.000Z' }
      ],
      settings: {
        siteTitle: 'Tuzhi Saath',
        tagline: 'Where Two Souls Find Their Saath',
        officeAddress: 'Suite 304, Heritage Chambers, New Link Road, Andheri West, Mumbai, Maharashtra 400053',
        phone: '+91 98230 45120',
        email: 'info@tujhisaath.com',
        whatsapp: '919823045120',
        announcementBanner: 'Every profile is manually ID-verified by our team before going live.',
        heroHeading: 'Find Your Perfect Match',
        heroSubcopy: 'Verified profiles, Indian family values & dedicated matchmaking guidance.',
        requireAdminApproval: true,
        plans: [
          { id: 'basic', name: 'Basic', badge: '', price: 'Free', validity: 'Unlimited', features: ['Create & manage detailed profile', 'Upload up to 5 gallery photos', 'ID verification badge upon approval', 'Browse verified match previews'], cta: 'Register Free' },
          { id: 'premium', name: 'Premium', badge: 'POPULAR', price: 'Pricing on request', validity: '6 Months (Subject to final plan)', features: ['Everything in Basic plan', 'Unlock verified contact details', 'Unlimited Express Interest & messaging', 'Priority spotlight placement'], cta: 'Enquire Now' },
          { id: 'assisted', name: 'Assisted', badge: 'CONCIERGE', price: 'Pricing on request', validity: '12 Months (Personal RM)', features: ['Everything in Premium plan', 'Dedicated relationship manager', 'Hand-curated family matches', 'Personal meeting & call coordination'], cta: 'Talk to Our Team' }
        ]
      },
      activityLog: [
        { id: 'act_1', text: 'Rohan More submitted registration awaiting ID verification.', time: '2026-12-06T16:40:00.000Z' },
        { id: 'act_2', text: 'Mangalam Vivaah Kendra submitted a partnership application.', time: '2026-12-06T11:25:00.000Z' },
        { id: 'act_3', text: 'Shubhangi Kulkarni submitted an inquiry on Assisted Plan Guidance.', time: '2026-12-06T08:45:00.000Z' }
      ]
    };
    saveLocalDb(db);
    return db;
  }

  function saveLocalDb(db) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); } catch (e) {}
  }

  function sanitizePublicProfile(u) {
    const p = u.profile || {};
    const parts = String(p.full_name || 'Member').trim().split(/\s+/);
    const shortName = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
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
      profile_photo: p.profile_photo || 'assets/images/real/bride-2.jpg',
      verified: u.verificationStatus === 'verified',
      membershipPlan: u.membershipPlan || 'Basic'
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
    if (!r.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  function getLocalSessionUid() {
    try { return localStorage.getItem(SESSION_KEY) || ''; } catch (e) { return ''; }
  }
  function setLocalSessionUid(uid) {
    try { if (uid) localStorage.setItem(SESSION_KEY, uid); else localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  const TS_API = {
    escapeHtml,
    async getMode() { return detectMode(); },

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
      const gender = filters.gender || 'all';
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
        .filter(p => p.age >= minAge && p.age <= maxAge);
      return { ok: true, profiles };
    },

    async register(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/auth/register', payload);
      const db = await ensureLocalDb();
      const email = String(payload.email || '').trim().toLowerCase();
      const username = String(payload.username || '').trim();
      if (db.users.some(u => u.email === email || u.username.toLowerCase() === username.toLowerCase())) {
        throw new Error('Email or username is already registered.');
      }
      const now = new Date().toISOString();
      const reqAppr = db.settings.requireAdminApproval !== false;
      const profile = {
        ...payload,
        profile_photo: payload.profile_photo_data || (payload.profile_for === 'groom' ? 'assets/images/real/groom-4.jpg' : 'assets/images/real/bride-2.jpg'),
        photos: payload.photos_data || []
      };
      delete profile.password; delete profile.website; delete profile.profile_photo_data; delete profile.photos_data; delete profile.id_document_data;
      profile.completionPct = calcCompletion(profile);
      const newUser = {
        id: 'usr_' + Date.now(), username, email, mobile: payload.mobile || '', role: 'user',
        status: reqAppr ? 'pending' : 'active', verificationStatus: reqAppr ? 'pending' : 'verified',
        membershipPlan: 'Basic', passwordHash: await simpleHash(payload.password), createdAt: now, updatedAt: now, profile
      };
      db.users.unshift(newUser);
      db.activityLog.unshift({ id: 'act_' + Date.now(), text: `${profile.full_name} registered — status: ${newUser.status}.`, time: now });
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
      if (u.status === 'deactivated') throw new Error('Your account has been deactivated.');
      setLocalSessionUid(u.id);
      return { ok: true, user: u };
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
      const sent = db.interests.filter(i => i.fromUserId === u.id).map(i => ({ ...i, target: sanitizePublicProfile(db.users.find(x => x.id === i.toUserId) || {}) }));
      const received = db.interests.filter(i => i.toUserId === u.id).map(i => ({ ...i, sender: sanitizePublicProfile(db.users.find(x => x.id === i.fromUserId) || {}) }));
      return { ok: true, user: u, interests: { sent, received } };
    },

    async updateMyProfile(payload) {
      if (await detectMode() === 'server') return apiReq('PUT', '/api/me/profile', payload);
      const db = await ensureLocalDb();
      const u = db.users.find(x => x.id === getLocalSessionUid());
      if (!u) throw new Error('Not authenticated.');
      if (payload.mobile !== undefined) u.mobile = payload.mobile;
      if (payload.profile_photo_data) u.profile.profile_photo = payload.profile_photo_data;
      Object.assign(u.profile, payload);
      delete u.profile.profile_photo_data;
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
      const matches = db.users.filter(u => u.role === 'user' && u.status === 'active' && u.id !== me.id).map(u => {
        const pub = sanitizePublicProfile(u);
        pub.company = u.profile.company; pub.family_type = u.profile.family_type; pub.mother_tongue = u.profile.mother_tongue;
        if (me.membershipPlan === 'Premium' || me.membershipPlan === 'Assisted') { pub.contactUnlocked = true; pub.mobile = u.mobile; pub.email = u.email; }
        return pub;
      });
      return { ok: true, matches };
    },

    async expressInterest(toUserId, message) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/matches/interest', { toUserId, message });
      const db = await ensureLocalDb();
      const uid = getLocalSessionUid();
      if (!uid) throw new Error('Please log in to express interest.');
      const ex = db.interests.find(i => i.fromUserId === uid && i.toUserId === toUserId);
      if (ex) return { ok: true, alreadySent: true };
      db.interests.unshift({ id: 'int_' + Date.now(), fromUserId: uid, toUserId, message: message || 'Interested in connecting.', status: 'sent', createdAt: new Date().toISOString() });
      saveLocalDb(db);
      return { ok: true };
    },

    async submitInquiry(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/inquiries', payload);
      const db = await ensureLocalDb();
      const now = new Date().toISOString();
      const inq = { id: 'inq_' + Date.now(), ...payload, status: 'new', adminNotes: '', emailNotificationQueued: true, createdAt: now };
      db.inquiries.unshift(inq);
      db.activityLog.unshift({ id: 'act_' + Date.now(), text: `New inquiry from ${payload.name}.`, time: now });
      saveLocalDb(db);
      return { ok: true, inquiry: inq };
    },

    async submitPartnership(payload) {
      if (await detectMode() === 'server') return apiReq('POST', '/api/partnerships', payload);
      const db = await ensureLocalDb();
      const now = new Date().toISOString();
      const prt = { id: 'prt_' + Date.now(), ...payload, status: 'pending', adminNotes: '', createdAt: now };
      db.partnerships.unshift(prt);
      db.activityLog.unshift({ id: 'act_' + Date.now(), text: `Partnership application from ${payload.org_name}.`, time: now });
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
        stats: {
          totalUsers: members.length,
          activeUsers: members.filter(u => u.status === 'active').length,
          pendingUsers: members.filter(u => u.status === 'pending').length,
          deactivatedUsers: members.filter(u => u.status === 'deactivated').length,
          brides: members.filter(u => u.profile.profile_for === 'bride').length,
          grooms: members.filter(u => u.profile.profile_for === 'groom').length,
          totalInquiries: db.inquiries.length,
          newInquiries: db.inquiries.filter(i => i.status === 'new').length,
          totalPartnerships: db.partnerships.length,
          pendingPartnerships: db.partnerships.filter(p => p.status === 'pending').length,
          approvedPartners: db.partnerships.filter(p => p.status === 'approved').length,
          totalInterests: db.interests.length
        },
        users: members, inquiries: db.inquiries, partnerships: db.partnerships, settings: db.settings, activityLog: db.activityLog
      };
    },

    async adminUpdateUser(id, patch) {
      if (await detectMode() === 'server') return apiReq('PATCH', `/api/admin/users/${id}`, patch);
      const db = await ensureLocalDb();
      const u = db.users.find(x => x.id === id);
      if (!u) throw new Error('User not found.');
      if (patch.status) u.status = patch.status;
      if (patch.verificationStatus) u.verificationStatus = patch.verificationStatus;
      if (patch.membershipPlan) u.membershipPlan = patch.membershipPlan;
      if (patch.mobile !== undefined) u.mobile = patch.mobile;
      if (patch.email !== undefined) u.email = patch.email;
      if (patch.profile) { u.profile = { ...u.profile, ...patch.profile }; u.profile.completionPct = calcCompletion(u.profile); }
      saveLocalDb(db);
      return { ok: true, user: u };
    },

    async adminDeleteUser(id) {
      if (await detectMode() === 'server') return apiReq('DELETE', `/api/admin/users/${id}`);
      const db = await ensureLocalDb();
      db.users = db.users.filter(x => x.id !== id);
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
