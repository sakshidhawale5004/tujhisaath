# Tuzhi Saath — Matrimonial Website (Full-Stack Web App)

HTML5 · CSS3 · Bootstrap 5.3 · Vanilla JS · Three.js · Node.js Backend (`server.js`)

## Pages & Portals
| File | Page / Portal |
|---|---|
| `index.html` | Home: Royal Indian Couple Hero & Quick Match Search, Maroon Trust Ribbon, About Collage, Regional & Community Showcase, Featured Verified Matches, Tuzhi Saath Difference Comparison, How It Works, Services, Monochrome Mehndi Banner, Membership Plans, Success Stories Carousel, Family FAQ Accordion & Inquiry Form |
| `about.html` | About Tuzhi Saath — origin story, verification metrics strip, core pillars & 5-point family charter |
| `how-it-works.html` | How It Works — 4-stage onboarding, 6-step profile breakdown & ID Verification Privacy Matrix |
| `register.html` | Matrimony Registration — assurance strip, Bride/Groom 6-step form, completion %, multi-photo + ID upload & profile tips |
| `login.html` | User & Super Admin Login — role switcher, 3D flip Forgot Password / Account Recovery & portal security panel |
| `inquiry.html` | Inquiry — quick topic selector, inquiry form stored in Super Admin, WhatsApp desk & resolution timeline |
| `partnership.html` | Partnership — community/bureau partner categories, approved partners showcase, application form & partner benefits |
| `contact.html` | Contact Us — Pune office info, phone, email, WhatsApp, direct message form & regional desk hours |
| `privacy-policy.html` | Privacy Policy template (client to review & approve) |
| `terms.html` | Terms & Conditions template (client to review & approve) |
| `dashboard.html` | Private Member Dashboard — match discovery/filtering, profile & photo editing, completion %, sent/received interests & password change |
| `admin.html` | Super Admin Dashboard — KPI summary & stats, approve/activate/deactivate/edit/delete users, ID verification check, inquiries, partnership approvals & live site settings |

## "A Divine Union" Preloader
- `js/loader.js` + `css/style.css` render straight horizontal edge-to-edge Parvati & Shiv hands reaching across from left and right viewport edges, with swaying marigold garlands, brass temple bell, falling crimson petals, golden divine spark, *"A Divine Union"* calligraphy, and `Tuzhi Saath` mark.
- Plays on initial session visit and fades smoothly on repeat page navigation. Use `?intro=1` or **Replay Intro** in the footer anytime.

## Running Locally (Full-Stack Mode)
```bash
node server.js
```
Open `http://localhost:3000`.
- Data persists in `data/db.json` and uploaded files in `data/uploads/` (ignored from git via `.gitignore`).
- Passwords use salted `crypto.scryptSync` hashing and HMAC-SHA256 `HttpOnly` session cookies.
- When previewed statically without `node server.js`, `js/api.js` provides a transparent `localStorage` persistence fallback.

## Demo Preview Accounts
- **Sample Member**: `ananya@tujhisaath.com` / `Member@2026`
- **Super Admin**: `admin@tujhisaath.com` / `Admin@Tuzhi2026`
