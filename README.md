# Tujhi Saath — Matrimonial Website (Full-Stack Web App)

HTML5 · CSS3 · Bootstrap 5.3 · Vanilla JS · Three.js · Node.js & Vercel Serverless (`server.js` + `api/index.js`)

## Pages & Portals
| File | Page / Portal |
|---|---|
| `index.html` | Home: Royal Indian Couple Hero & Quick Match Search, Maroon Trust Ribbon, About Collage, Regional & Community Showcase, Featured Verified Matches, Tujhi Saath Difference Comparison, How It Works, Services, Monochrome Mehndi Banner, Membership Plans, Success Stories Carousel, Family FAQ Accordion & Inquiry Form |
| `about.html` | About Tujhi Saath — origin story, verification metrics strip, core pillars & 5-point family charter |
| `how-it-works.html` | How It Works — 4-stage onboarding, 6-step profile breakdown & ID Verification Privacy Matrix |
| `register.html` | Matrimony Registration — assurance strip, Bride/Groom 6-step form, completion %, multi-photo + ID upload & AI biodata autofill |
| `login.html` | User & Super Admin Login — Mobile/Email OTP, Continue with Google, Password login, 3D flip Account Recovery & security panel |
| `inquiry.html` | Inquiry — quick topic selector, inquiry form stored in Super Admin, WhatsApp desk & resolution timeline |
| `partnership.html` | Partnership — community/bureau partner categories, approved partners showcase, application form & partner benefits |
| `contact.html` | Contact Us — office info, phone, email, WhatsApp, direct message form & regional desk hours |
| `privacy-policy.html` | Privacy Policy template (client to review & approve) |
| `terms.html` | Terms & Conditions template (client to review & approve) |
| `dashboard.html` | Private Member Dashboard — match discovery/filtering, profile & photo editing, completion %, sent/received interests, messaging & password change |
| `admin.html` | Super Admin Dashboard — live Cloud Sync status & 15s auto-refresh, 7-day analytics chart, registrations & bulk actions, Login Activity & Sign-In Leads monitor, manual onboarding, CSV export, ID/biodata inspection, inquiries, memberships, partnerships & live site settings |

## Deploying on Vercel with Cross-Device Sync (Upstash Redis / Vercel KV)
1. Push this repository to GitHub (connected to Vercel). `vercel.json` routes `/api/*` to `api/index.js`.
2. In your **Vercel Project Dashboard** → **Storage / Marketplace** → create/connect **Upstash Redis** (Free Tier). Vercel sets `KV_REST_API_URL` & `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`).
3. Optional: set `SESSION_SECRET` in Vercel Environment Variables (otherwise derived deterministically from your KV token).
4. **Redeploy** the project in Vercel. Open `admin.html` and verify the green **Cloud Sync Active · Upstash Redis / Vercel KV** indicator appears.

## Running Locally (Full-Stack Mode)
```bash
node server.js
```
Open `http://localhost:3000`.
- Data persists in `data/db.json` and uploaded files in `data/uploads/` (ignored from git via `.gitignore`), or in Upstash Redis if `UPSTASH_REDIS_REST_URL` / `KV_REST_API_URL` env vars are set.
- Passwords use salted `crypto.scryptSync` hashing and HMAC-SHA256 `HttpOnly` session cookies.
- When opened purely statically without an `/api/` server or cloud DB, `js/api.js` falls back to browser `localStorage` + `IndexedDB`.

## Demo Preview Account
- **Super Admin**: `admin@tujhisaath.com` / `Admin@Tujhi2026`
