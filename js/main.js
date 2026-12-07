/* =========================================================
   Tuzhi Saath — Core Site Interactions & Form Wiring
   ========================================================= */
(function () {
  'use strict';

  const DEFAULT_WA = '919823045120';
  const WA_MSG = 'Namaste Tuzhi Saath, I would like to know more about your matrimonial services.';

  const STORIES = [
    {
      couple: 'Aarti & Rohan',
      route: 'Pune to Mumbai',
      quote: 'Tuzhi Saath made our families feel safe from day one. Every detail was verified, our parents spoke comfortably, and we found our lifelong Saath within three months.',
      date: 'Married Nov 2025',
      image: 'assets/images/real/hero-fireworks-couple.jpg'
    },
    {
      couple: 'Snehal & Omkar',
      route: 'Kolhapur to Pune',
      quote: 'The assisted relationship manager understood our cultural preferences and family expectations effortlessly. Forever grateful to the entire Tuzhi Saath team.',
      date: 'Married Feb 2026',
      image: 'assets/images/real/couple-rose-petals.jpg'
    },
    {
      couple: 'Neha & Pranav',
      route: 'Nashik to Bengaluru',
      quote: 'Privacy and genuine ID verification were our biggest priorities. Meeting through Tuzhi Saath felt as warm and trustworthy as a family introduction.',
      date: 'Married May 2026',
      image: 'assets/images/real/couple-outdoors.jpg'
    }
  ];

  function esc(s) {
    return window.TS_API ? window.TS_API.escapeHtml(s) : String(s || '');
  }

  function showToast(msg, err) {
    let wrap = document.querySelector('.toast-container');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toast-container position-fixed top-0 end-0 p-3';
      wrap.style.zIndex = '1090';
      document.body.appendChild(wrap);
    }
    const t = document.createElement('div');
    t.className = `toast align-items-center text-white border-0 ${err ? 'bg-danger' : ''}`;
    if (!err) t.style.background = 'linear-gradient(135deg,#6E2234,#581B29)';
    t.innerHTML =
      `<div class="d-flex"><div class="toast-body"><i class="bi ${err ? 'bi-exclamation-circle' : 'bi-heart-fill'} me-2"></i>${esc(msg)}</div>` +
      '<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>';
    wrap.appendChild(t);
    if (window.bootstrap) {
      new bootstrap.Toast(t, { delay: 4500 }).show();
    } else {
      t.classList.add('show');
      setTimeout(() => t.remove(), 4500);
    }
  }
  window.tsShowToast = showToast;

  async function fileToCompactDataUrl(file, isImageOnly) {
    if (!file) return '';
    if (!file.type.startsWith('image/')) {
      return new Promise((resolve) => {
        const rd = new FileReader();
        rd.onload = () => resolve(typeof rd.result === 'string' ? rd.result : '');
        rd.onerror = () => resolve('');
        rd.readAsDataURL(file);
      });
    }
    return new Promise((resolve) => {
      const rd = new FileReader();
      rd.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 900;
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
            else { w = Math.round(w * maxDim / h); h = maxDim; }
          }
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => resolve(typeof rd.result === 'string' ? rd.result : '');
        img.src = rd.result;
      };
      rd.onerror = () => resolve('');
      rd.readAsDataURL(file);
    });
  }
  window.tsFileToDataUrl = fileToCompactDataUrl;

  document.addEventListener('DOMContentLoaded', () => {
    initNavbar();
    initRevealAndTilt();
    initHero3D();
    hydratePublicSettings();
    initFeaturedMatches();
    initMatchesDirectory();
    initSphereGallery();
    initCompatCalculator();
    initSwipeDeck();
    initStoryCarousel();
    initGenericForms();
    initRegister();
    initLogin();
    initPasswordToggles();
  });

  function applyWhatsApp(waNum) {
    const clean = String(waNum || DEFAULT_WA).replace(/[^0-9]/g, '') || DEFAULT_WA;
    const url = `https://wa.me/${clean}?text=${encodeURIComponent(WA_MSG)}`;
    document.querySelectorAll('[data-wa]').forEach(a => {
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener';
    });
  }

  async function hydratePublicSettings() {
    applyWhatsApp(DEFAULT_WA);
    if (!window.TS_API) return;
    try {
      const res = await window.TS_API.getPublicConfig();
      const s = res.settings || {};
      applyWhatsApp(s.whatsapp);
      document.querySelectorAll('[data-cfg="officeAddress"]').forEach(el => { el.textContent = s.officeAddress || ''; });
      document.querySelectorAll('[data-cfg="phone"]').forEach(el => {
        el.textContent = s.phone || '';
        if (el.tagName === 'A') el.href = 'tel:' + String(s.phone || '').replace(/\s+/g, '');
      });
      document.querySelectorAll('[data-cfg="email"]').forEach(el => {
        el.textContent = s.email || '';
        if (el.tagName === 'A') el.href = 'mailto:' + (s.email || '');
      });
      document.querySelectorAll('[data-cfg="announcementBanner"]').forEach(el => {
        if (s.announcementBanner) el.textContent = s.announcementBanner;
      });
      if (s.heroHeading) {
        const hh = document.querySelector('[data-cfg="heroHeading"]');
        if (hh) hh.textContent = s.heroHeading;
      }
      if (s.heroSubcopy) {
        const hs = document.querySelector('[data-cfg="heroSubcopy"]');
        if (hs) hs.textContent = s.heroSubcopy;
      }
      if (Array.isArray(s.plans)) renderPlans(s.plans);
      if (Array.isArray(res.approvedPartners)) renderApprovedPartners(res.approvedPartners);
    } catch (e) {}

    // Update navbar auth state if already signed in
    try {
      const me = await window.TS_API.getMe();
      if (me && me.user) {
        const ctaBox = document.getElementById('navAuthCta');
        if (ctaBox) {
          const dest = me.user.role === 'super_admin' ? 'admin.html' : 'dashboard.html';
          const label = me.user.role === 'super_admin' ? 'Super Admin' : 'My Dashboard';
          ctaBox.innerHTML = `<a href="${dest}" class="btn btn-ts btn-sm"><i class="bi bi-speedometer2 me-1"></i>${label}</a>`;
        }
      }
    } catch (e) {}
  }

  function renderPlans(plans) {
    const grid = document.getElementById('membershipGrid');
    if (!grid) return;
    grid.innerHTML = plans.map((p, idx) => {
      const feat = idx === 1;
      const btnCls = feat ? 'btn-gold' : 'btn-ts-outline';
      const href = p.id === 'basic' ? 'register.html' : 'inquiry.html?plan=' + encodeURIComponent(p.name);
      const items = (p.features || []).map(f => `<li><i class="bi bi-check2"></i>${esc(f)}</li>`).join('');
      return `
        <div class="col-md-4" data-reveal data-delay="${idx * 100}">
          <div class="plan ${feat ? 'featured' : ''}" data-tilt="5">
            ${p.badge ? `<span class="tag">${esc(p.badge)}</span>` : ''}
            <h3>${esc(p.name)}</h3>
            <div class="price">${esc(p.price)}</div>
            ${p.validity ? `<div class="small mb-3 ${feat ? 'text-white-50' : 'text-muted'}">${esc(p.validity)}</div>` : ''}
            <ul>${items}</ul>
            <a href="${href}" class="btn ${btnCls} w-100">${esc(p.cta || 'Choose Plan')}</a>
          </div>
        </div>`;
    }).join('');
    grid.querySelectorAll('[data-reveal]').forEach(el => el.classList.add('in'));
  }

  function renderApprovedPartners(partners) {
    const wrap = document.getElementById('approvedPartnersList');
    if (!wrap) return;
    if (!partners.length) {
      wrap.innerHTML = '<p class="text-muted small mb-0">Community partnerships will appear here once approved.</p>';
      return;
    }
    wrap.innerHTML = partners.map(p => `
      <div class="col-md-6">
        <div class="p-3 rounded-4 bg-white border h-100 d-flex align-items-center justify-content-between gap-2">
          <div>
            <strong class="d-block">${esc(p.org_name)}</strong>
            <small class="text-muted">${esc(p.type)}${p.city ? ' · ' + esc(p.city) : ''}</small>
          </div>
          <span class="badge rounded-pill text-bg-success"><i class="bi bi-patch-check-fill me-1"></i>Partner</span>
        </div>
      </div>`).join('');
  }

  function initNavbar() {
    const wrap = document.querySelector('.ts-nav-wrap');
    const toTop = document.querySelector('.to-top');
    const onScroll = () => {
      const y = window.scrollY;
      if (wrap) wrap.classList.toggle('scrolled', y > 36);
      if (toTop) toTop.classList.toggle('show', y > 550);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if (toTop) toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

    const file = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    document.querySelectorAll('.ts-nav .nav-link').forEach(a => {
      const href = (a.getAttribute('href') || '').toLowerCase();
      if (href === file) a.classList.add('active');
      a.addEventListener('click', () => {
        const c = document.querySelector('.navbar-collapse.show');
        if (c && window.bootstrap) bootstrap.Collapse.getOrCreateInstance(c).hide();
      });
    });
  }

  function initRevealAndTilt() {
    const ro = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); }
    }), { threshold: 0.12 });
    document.querySelectorAll('[data-reveal]').forEach(el => {
      el.style.transitionDelay = (el.dataset.delay || 0) + 'ms';
      ro.observe(el);
    });

    const fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
    document.querySelectorAll('[data-tilt]').forEach(el => {
      if (!el.querySelector('.tilt-glare')) {
        const g = document.createElement('span');
        g.className = 'tilt-glare';
        el.appendChild(g);
      }
      if (!fine) return;
      const max = +el.dataset.tilt || 8;
      el.addEventListener('mousemove', e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.transform = `perspective(900px) rotateX(${(0.5 - py) * max}deg) rotateY(${(px - 0.5) * max}deg) translateZ(4px)`;
        el.style.setProperty('--gx', px * 100 + '%');
        el.style.setProperty('--gy', py * 100 + '%');
      });
      el.addEventListener('mouseleave', () => { el.style.transform = ''; });
    });

    document.querySelectorAll('.flip').forEach(f => f.addEventListener('click', () => {
      if (!fine) f.classList.toggle('flipped');
    }));
  }

  function initHero3D() {
    const canvas = document.getElementById('hero3d');
    if (!canvas || !window.THREE) return;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { return; }
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 16);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const P = 240;
    const pg = new THREE.BufferGeometry();
    const pos = new Float32Array(P * 3);
    for (let i = 0; i < P * 3; i++) {
      pos[i] = (Math.random() - 0.5) * (i % 3 === 2 ? 10 : 30);
    }
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(pg, new THREE.PointsMaterial({
      color: 0xEAD097,
      size: 0.085,
      transparent: true,
      opacity: 0.72
    }));
    scene.add(dust);

    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    let visible = true;
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(canvas);
    const clock = new THREE.Clock();
    (function loop() {
      requestAnimationFrame(loop);
      if (!visible) return;
      const t = clock.getElapsedTime();
      dust.rotation.y = t * 0.025;
      dust.position.y = Math.sin(t * 0.4) * 0.35;
      renderer.render(scene, camera);
    })();
  }

  /* ---------- Featured Verified Matches & Hero Search ---------- */
  async function initFeaturedMatches() {
    const grid = document.getElementById('featuredMatchesGrid');
    if (!grid || !window.TS_API) return;

    let currentFilters = { gender: 'all' };

    async function loadAndRender() {
      try {
        const res = await window.TS_API.getFeaturedProfiles(currentFilters);
        const list = res.profiles || [];
        if (!list.length) {
          grid.innerHTML = '<div class="col-12 text-center py-4"><p class="text-muted mb-2">No verified profiles matched your filter criteria.</p><button type="button" class="btn btn-ts-outline btn-sm" id="resetMatchFilters">Show All Featured Profiles</button></div>';
          document.getElementById('resetMatchFilters')?.addEventListener('click', () => {
            currentFilters = { gender: 'all' };
            document.querySelectorAll('.filter-pill').forEach(b => b.classList.toggle('active', b.dataset.gender === 'all'));
            loadAndRender();
          });
          return;
        }
        grid.innerHTML = list.slice(0, 8).map(p => `
          <div class="col-sm-6 col-lg-3">
            <article class="match-card">
              <div class="mc-photo">
                <img src="${esc(p.profile_photo)}" alt="${esc(p.firstName)}" loading="lazy">
                ${p.verified ? '<span class="badge-verified"><i class="bi bi-check-circle-fill"></i> Verified</span>' : ''}
                <span class="badge-role-tag">${esc(p.roleTag)} · ${esc(p.religion)}</span>
              </div>
              <div class="mc-body">
                <div class="mc-head">
                  <h5 class="mc-name">${esc(p.firstName)}</h5>
                  <span class="mc-age">${esc(p.age)}</span>
                </div>
                <div class="mc-meta">
                  <div><i class="bi bi-geo-alt text-danger"></i><span>${esc(p.city)}, ${esc(p.state)}</span></div>
                  <div><i class="bi bi-mortarboard text-danger"></i><span>${esc(p.education)}</span></div>
                  <div><i class="bi bi-briefcase text-danger"></i><span>${esc(p.occupation)}</span></div>
                </div>
                <div class="mc-actions">
                  <button type="button" class="btn-mc-view" data-view-profile="${esc(p.id)}"><i class="bi bi-eye me-1"></i>View</button>
                  <button type="button" class="btn-mc-interest" data-interest-id="${esc(p.id)}"><i class="bi bi-heart me-1"></i>Interest</button>
                </div>
              </div>
            </article>
          </div>
        `).join('');

        grid.querySelectorAll('[data-view-profile]').forEach(btn => {
          btn.addEventListener('click', () => {
            const prof = list.find(x => x.id === btn.dataset.viewProfile);
            if (prof) openProfileModal(prof);
          });
        });

        grid.querySelectorAll('[data-interest-id]').forEach(btn => {
          btn.addEventListener('click', async () => {
            try {
              const r = await window.TS_API.expressInterest(btn.dataset.interestId);
              showToast(r.alreadySent ? 'You have already expressed interest in this profile.' : 'Interest sent! The family will be notified.');
            } catch (err) {
              showToast('Please log in or register as a member to express interest.', true);
              setTimeout(() => { window.location.href = 'login.html'; }, 1300);
            }
          });
        });
      } catch (e) {}
    }

    document.querySelectorAll('.filter-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilters.gender = btn.dataset.gender || 'all';
        loadAndRender();
      });
    });

    const heroForm = document.getElementById('heroSearchForm');
    if (heroForm) {
      heroForm.addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(heroForm);
        const ageRange = String(fd.get('ageRange') || '21-35').split('-');
        currentFilters = {
          gender: fd.get('gender') || 'all',
          minAge: ageRange[0] || 21,
          maxAge: ageRange[1] || 40,
          religion: fd.get('religion') || 'Any',
          city: fd.get('city') || ''
        };
        document.querySelectorAll('.filter-pill').forEach(b => b.classList.toggle('active', b.dataset.gender === currentFilters.gender));
        loadAndRender();
        document.getElementById('featured-matches')?.scrollIntoView({ behavior: 'smooth' });
      });
    }

    loadAndRender();
  }

  function openProfileModal(p) {
    let modalEl = document.getElementById('profilePreviewModal');
    if (!modalEl) return;
    modalEl.querySelector('[data-mp-photo]').src = p.profile_photo;
    modalEl.querySelector('[data-mp-name]').textContent = `${p.firstName} · ${p.age} yrs`;
    modalEl.querySelector('[data-mp-sub]').textContent = `${p.roleTag} · ${p.height} · ${p.marital_status}`;
    modalEl.querySelector('[data-mp-loc]').textContent = `${p.city}, ${p.state}`;
    modalEl.querySelector('[data-mp-comm]').textContent = `${p.religion}${p.community ? ' · ' + p.community : ''}`;
    modalEl.querySelector('[data-mp-edu]').textContent = p.education;
    modalEl.querySelector('[data-mp-occ]').textContent = p.occupation;
    modalEl.querySelector('[data-mp-about]').textContent = p.about || 'Verified matrimonial profile.';
    if (window.bootstrap) bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  /* ---------- Success Stories Carousel ---------- */
  function initStoryCarousel() {
    const wrap = document.getElementById('storyCard');
    if (!wrap) return;
    let idx = 0;
    const render = () => {
      const s = STORIES[idx];
      wrap.querySelector('[data-st-img]').src = s.image;
      wrap.querySelector('[data-st-couple]').textContent = s.couple;
      wrap.querySelector('[data-st-route]').textContent = s.route;
      wrap.querySelector('[data-st-quote]').textContent = s.quote;
      wrap.querySelector('[data-st-date]').textContent = '• ' + s.date;
      wrap.querySelectorAll('.story-dot').forEach((d, i) => d.classList.toggle('active', i === idx));
    };
    wrap.querySelector('[data-st-prev]')?.addEventListener('click', () => { idx = (idx - 1 + STORIES.length) % STORIES.length; render(); });
    wrap.querySelector('[data-st-next]')?.addEventListener('click', () => { idx = (idx + 1) % STORIES.length; render(); });
    wrap.querySelectorAll('.story-dot').forEach((d, i) => d.addEventListener('click', () => { idx = i; render(); }));
    render();
  }

  /* ---------- Inquiry & Partnership Forms ---------- */
  function initGenericForms() {
    document.querySelectorAll('form.ts-form').forEach(form => {
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const hp = form.querySelector('.hp-field input');
        if (hp && hp.value) return;
        if (!form.checkValidity()) { form.classList.add('was-validated'); return; }
        const ep = form.dataset.endpoint;
        const fd = new FormData(form);
        const payload = Object.fromEntries(fd.entries());
        try {
          if (ep === 'inquiry') {
            await window.TS_API.submitInquiry(payload);
          } else if (ep === 'partnership') {
            await window.TS_API.submitPartnership(payload);
          }
          showToast(form.dataset.success || 'Submitted successfully!');
          form.reset();
          form.classList.remove('was-validated');
        } catch (err) {
          showToast(err.message || 'Submission failed. Please try again.', true);
        }
      });
    });

    // Pre-fill inquiry subject if ?plan=... query param is present
    const planParam = new URLSearchParams(window.location.search).get('plan');
    if (planParam) {
      const subInput = document.querySelector('input[name="subject"]');
      if (subInput && !subInput.value) subInput.value = `Membership Plan Inquiry: ${planParam}`;
      const msgBox = document.querySelector('textarea[name="message"]');
      if (msgBox && !msgBox.value) msgBox.value = `Namaste, I would like pricing, validity, and guidance for the ${planParam} membership plan.`;
    }
  }

  function initPasswordToggles() {
    document.querySelectorAll('.pw-toggle').forEach(b => b.addEventListener('click', () => {
      const i = b.parentElement.querySelector('input');
      if (!i) return;
      i.type = i.type === 'password' ? 'text' : 'password';
      b.innerHTML = i.type === 'password' ? '<i class="bi bi-eye"></i>' : '<i class="bi bi-eye-slash"></i>';
    }));
  }

  /* ---------- 6-Step Matrimony Registration ---------- */
  function initRegister() {
    const form = document.getElementById('regForm');
    if (!form) return;
    const panes = [...form.querySelectorAll('.step-pane')];
    const sts = [...document.querySelectorAll('.stepper .st')];
    const bar = document.querySelector('.stepper .bar');
    let cur = 0;

    const show = (i, scroll = true) => {
      cur = i;
      panes.forEach((p, k) => p.classList.toggle('active', k === i));
      sts.forEach((s, k) => { s.classList.toggle('active', k === i); s.classList.toggle('done', k < i); });
      if (bar) bar.style.width = (90 * i / (panes.length - 1)) + '%';
      form.querySelector('[data-prev]').classList.toggle('invisible', i === 0);
      form.querySelector('[data-next]').classList.toggle('d-none', i === panes.length - 1);
      form.querySelector('[type=submit]').classList.toggle('d-none', i !== panes.length - 1);
      if (scroll) document.querySelector('.reg-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    };

    const validPane = p => {
      const els = [...p.querySelectorAll('input,select,textarea')];
      const ok = els.every(el => el.checkValidity());
      p.classList.add('was-validated');
      return ok;
    };

    form.querySelector('[data-next]').addEventListener('click', () => { if (validPane(panes[cur])) show(cur + 1); });
    form.querySelector('[data-prev]').addEventListener('click', () => show(cur - 1));

    const pw = form.querySelector('#pw'), pw2 = form.querySelector('#pw2');
    const chk = () => pw2.setCustomValidity(pw.value === pw2.value ? '' : 'Passwords do not match');
    pw.addEventListener('input', chk);
    pw2.addEventListener('input', chk);

    form.querySelectorAll('input[name=profile_for]').forEach(r => r.addEventListener('change', () => {
      document.querySelectorAll('[data-who]').forEach(el => { el.textContent = r.value === 'bride' ? 'Bride' : 'Groom'; });
    }));

    const fields = [...form.querySelectorAll('input:not([type=radio]):not([type=checkbox]):not(.hp),select,textarea')];
    const pct = document.querySelector('.completion .progress-bar'), pctT = document.querySelector('.completion b');
    const upd = () => {
      const filled = fields.filter(f => f.type === 'file' ? f.files.length : f.value.trim()).length;
      const v = Math.round(filled / fields.length * 100);
      if (pct) pct.style.width = v + '%';
      if (pctT) pctT.textContent = v + '%';
    };
    form.addEventListener('input', upd);
    form.addEventListener('change', upd);
    upd();

    form.querySelectorAll('input[type=file][data-preview]').forEach(inp => {
      const box = document.querySelector(inp.dataset.preview);
      inp.addEventListener('change', () => {
        if (!box) return;
        box.innerHTML = '';
        [...inp.files].slice(0, 5).forEach(f => {
          if (!f.type.startsWith('image/')) {
            box.insertAdjacentHTML('beforeend', `<span class="badge text-bg-light border p-2"><i class="bi bi-file-earmark me-1"></i>${esc(f.name)}</span>`);
            return;
          }
          const img = document.createElement('img');
          img.src = URL.createObjectURL(f);
          box.appendChild(img);
        });
      });
    });
    document.querySelectorAll('.upload-box').forEach(b => b.addEventListener('click', () => b.nextElementSibling.click()));

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (form.querySelector('.hp').value) return;
      if (!validPane(panes[cur])) return;
      const submitBtn = form.querySelector('[type=submit]');
      submitBtn.disabled = true;
      try {
        const fd = new FormData(form);
        const payload = Object.fromEntries(fd.entries());
        const profInp = form.querySelector('input[name="profile_photo"]');
        if (profInp && profInp.files[0]) payload.profile_photo_data = await fileToCompactDataUrl(profInp.files[0], true);
        const multiInp = form.querySelector('input[name="photos[]"]');
        if (multiInp && multiInp.files.length) {
          payload.photos_data = [];
          for (const f of [...multiInp.files].slice(0, 5)) {
            payload.photos_data.push(await fileToCompactDataUrl(f, true));
          }
        }
        const idInp = form.querySelector('input[name="id_document"]');
        if (idInp && idInp.files[0]) {
          payload.id_document_name = idInp.files[0].name;
          payload.id_document_data = await fileToCompactDataUrl(idInp.files[0], false);
        }
        await window.TS_API.register(payload);
        if (window.bootstrap) bootstrap.Modal.getOrCreateInstance('#regDone').show();
      } catch (err) {
        showToast(err.message || 'Registration failed. Please try again.', true);
      } finally {
        submitBtn.disabled = false;
      }
    });

    show(0, false);
  }

  /* ---------- Login & Forgot Password ---------- */
  function initLogin() {
    const inner = document.querySelector('.auth-inner');
    if (!inner) return;
    document.querySelectorAll('[data-flip]').forEach(b => b.addEventListener('click', e => {
      e.preventDefault();
      inner.classList.toggle('show-back');
    }));
    document.querySelectorAll('input[name=role]').forEach(r => r.addEventListener('change', () => {
      const admin = r.value === 'admin' && r.checked;
      document.querySelector('[data-role-title]').textContent = admin ? 'Super Admin Login' : 'Member Login';
      document.querySelector('[data-role-note]').classList.toggle('d-none', !admin);
    }));

    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', async e => {
        e.preventDefault();
        const hp = loginForm.querySelector('.hp-field input');
        if (hp && hp.value) return;
        if (!loginForm.checkValidity()) { loginForm.classList.add('was-validated'); return; }
        const fd = new FormData(loginForm);
        try {
          const res = await window.TS_API.login({
            login: fd.get('login'),
            password: fd.get('password'),
            role: fd.get('role'),
            remember: !!loginForm.querySelector('#rem')?.checked
          });
          showToast('Signed in successfully! Redirecting...');
          setTimeout(() => {
            window.location.href = res.user.role === 'super_admin' ? 'admin.html' : 'dashboard.html';
          }, 500);
        } catch (err) {
          showToast(err.message || 'Invalid credentials.', true);
        }
      });

      document.querySelectorAll('[data-demo-login]').forEach(btn => {
        btn.addEventListener('click', () => {
          const isAdmin = btn.dataset.demoLogin === 'admin';
          document.getElementById(isAdmin ? 'rA' : 'rU').checked = true;
          document.getElementById(isAdmin ? 'rA' : 'rU').dispatchEvent(new Event('change'));
          loginForm.querySelector('input[name="login"]').value = isAdmin ? 'admin@tujhisaath.com' : 'ananya@tujhisaath.com';
          loginForm.querySelector('input[name="password"]').value = isAdmin ? 'Admin@Tuzhi2026' : 'Member@2026';
        });
      });
    }

    const forgotForm = document.getElementById('forgotForm');
    if (forgotForm) {
      forgotForm.addEventListener('submit', async e => {
        e.preventDefault();
        if (!forgotForm.checkValidity()) { forgotForm.classList.add('was-validated'); return; }
        const fd = new FormData(forgotForm);
        try {
          const res = await window.TS_API.forgotPassword({
            email: fd.get('email'),
            newPassword: fd.get('newPassword') || ''
          });
          showToast(res.message || 'Reset request sent.');
          forgotForm.reset();
          inner.classList.remove('show-back');
        } catch (err) {
          showToast(err.message || 'Unable to process reset.', true);
        }
      });
    }
  }

  /* ---------- Full Matches Directory Page (matches.html) ---------- */
  async function initMatchesDirectory() {
    const grid = document.getElementById('matchesDirectoryGrid');
    const form = document.getElementById('matchesFilterForm');
    if (!grid || !form || !window.TS_API) return;

    const countLabel = document.getElementById('matchesCountLabel');
    const sortSel = document.getElementById('matchesSortSelect');
    const genderInput = document.getElementById('dirGenderInput');
    const genderPills = document.querySelectorAll('[data-dir-gender]');

    // Read URL params if navigated from home calculator / links
    const qs = new URLSearchParams(window.location.search);
    if (qs.get('gender') && ['all', 'bride', 'groom'].includes(qs.get('gender'))) {
      genderInput.value = qs.get('gender');
      genderPills.forEach(b => b.classList.toggle('active', b.dataset.dirGender === genderInput.value));
    }
    if (qs.get('city')) form.querySelector('[name="city"]').value = qs.get('city');
    if (qs.get('religion')) form.querySelector('[name="religion"]').value = qs.get('religion');

    async function loadDirectory() {
      const fd = new FormData(form);
      const ageParts = String(fd.get('ageRange') || '18-65').split('-');
      const filters = {
        gender: genderInput.value || 'all',
        minAge: ageParts[0] || 18,
        maxAge: ageParts[1] || 65,
        city: fd.get('city') || '',
        religion: fd.get('religion') || 'Any',
        q: String(fd.get('q') || '').trim()
      };
      try {
        const res = await window.TS_API.getFeaturedProfiles(filters);
        let list = [...(res.profiles || [])];
        const sortBy = sortSel ? sortSel.value : 'featured';
        if (sortBy === 'ageAsc') list.sort((a, b) => a.age - b.age);
        else if (sortBy === 'ageDesc') list.sort((a, b) => b.age - a.age);
        else list.sort((a, b) => (b.membershipPlan === 'Assisted' ? 2 : b.membershipPlan === 'Premium' ? 1 : 0) - (a.membershipPlan === 'Assisted' ? 2 : a.membershipPlan === 'Premium' ? 1 : 0));

        if (countLabel) countLabel.textContent = String(list.length);
        if (!list.length) {
          grid.innerHTML = '<div class="col-12 text-center py-5 bg-white rounded-4 border"><i class="bi bi-search-heart fs-1 text-danger d-block mb-2"></i><h5>No profiles match those filters yet</h5><p class="small text-muted mb-3">Try broadening city, age, or keyword filters to explore all verified families.</p><button type="button" class="btn btn-ts-outline btn-sm" id="emptyResetBtn">Show All Verified Matches</button></div>';
          document.getElementById('emptyResetBtn')?.addEventListener('click', resetAll);
          return;
        }

        grid.innerHTML = list.map(p => `
          <div class="col-sm-6 col-lg-3">
            <article class="match-card">
              <div class="mc-photo">
                <img src="${esc(p.profile_photo)}" alt="${esc(p.firstName)}" loading="lazy">
                ${p.verified ? '<span class="badge-verified"><i class="bi bi-check-circle-fill"></i> Verified</span>' : ''}
                <span class="badge-role-tag">${esc(p.roleTag)} · ${esc(p.religion)}${p.membershipPlan === 'Assisted' ? ' · Concierge' : ''}</span>
              </div>
              <div class="mc-body">
                <div class="mc-head">
                  <h5 class="mc-name">${esc(p.firstName)}</h5>
                  <span class="mc-age">${esc(p.age)}</span>
                </div>
                <div class="mc-meta">
                  <div><i class="bi bi-geo-alt text-danger"></i><span>${esc(p.city)}, ${esc(p.state)}</span></div>
                  <div><i class="bi bi-mortarboard text-danger"></i><span>${esc(p.education)}</span></div>
                  <div><i class="bi bi-briefcase text-danger"></i><span>${esc(p.occupation)}${p.community ? ' · ' + esc(p.community) : ''}</span></div>
                </div>
                <div class="mc-actions">
                  <button type="button" class="btn-mc-view" data-dir-view="${esc(p.id)}"><i class="bi bi-eye me-1"></i>View</button>
                  <button type="button" class="btn-mc-interest" data-dir-interest="${esc(p.id)}"><i class="bi bi-heart me-1"></i>Interest</button>
                </div>
              </div>
            </article>
          </div>
        `).join('');

        grid.querySelectorAll('[data-dir-view]').forEach(btn => {
          btn.addEventListener('click', () => {
            const prof = list.find(x => x.id === btn.dataset.dirView);
            if (prof) openProfileModal(prof);
          });
        });

        grid.querySelectorAll('[data-dir-interest]').forEach(btn => {
          btn.addEventListener('click', async () => {
            try {
              const r = await window.TS_API.expressInterest(btn.dataset.dirInterest);
              showToast(r.alreadySent ? 'Interest already sent to this family.' : 'Interest sent! The family will be notified.');
            } catch (err) {
              showToast('Please log in or register as a member to express interest.', true);
              setTimeout(() => { window.location.href = 'login.html'; }, 1200);
            }
          });
        });
      } catch (e) {}
    }

    function resetAll() {
      form.reset();
      genderInput.value = 'all';
      genderPills.forEach(b => b.classList.toggle('active', b.dataset.dirGender === 'all'));
      if (sortSel) sortSel.value = 'featured';
      loadDirectory();
    }

    genderPills.forEach(btn => {
      btn.addEventListener('click', () => {
        genderInput.value = btn.dataset.dirGender || 'all';
        genderPills.forEach(b => b.classList.toggle('active', b === btn));
        loadDirectory();
      });
    });

    form.addEventListener('submit', e => { e.preventDefault(); loadDirectory(); });
    form.querySelectorAll('select').forEach(s => s.addEventListener('change', loadDirectory));
    sortSel?.addEventListener('change', loadDirectory);
    document.getElementById('dirResetFilters')?.addEventListener('click', resetAll);

    loadDirectory();
  }

  /* ---------- Interactive Orbital Sphere Culture Gallery ---------- */
  function initSphereGallery() {
    const arc = document.getElementById('sphereArc');
    if (!arc) return;
    const cards = Array.from(arc.querySelectorAll('.sphere-card'));
    if (!cards.length) return;
    let offset = 0;
    const label = document.getElementById('sphereActiveLabel');

    function updateSlots() {
      const n = cards.length;
      cards.forEach((card, i) => {
        const slot = (i - offset + n) % n;
        card.setAttribute('data-slot', String(slot));
        card.style.order = String(slot);
        if (slot === 2 && label) {
          const cap = card.querySelector('.sphere-cap strong');
          if (cap) label.textContent = cap.textContent;
        }
      });
    }

    cards.forEach((card, i) => {
      card.addEventListener('click', () => {
        offset = (i - 2 + cards.length) % cards.length;
        updateSlots();
      });
    });

    document.getElementById('spherePrev')?.addEventListener('click', () => {
      offset = (offset - 1 + cards.length) % cards.length;
      updateSlots();
    });
    document.getElementById('sphereNext')?.addEventListener('click', () => {
      offset = (offset + 1) % cards.length;
      updateSlots();
    });

    updateSlots();
  }

  /* ---------- Interactive Compatibility & Family Values Calculator ---------- */
  function initCompatCalculator() {
    const panel = document.getElementById('compatCalcPanel');
    if (!panel) return;
    const state = { cultural: 94, family: 96, lifestyle: 92, relocation: 93 };
    panel.querySelectorAll('.compat-opt.active').forEach(btn => {
      if (btn.dataset.group) state[btn.dataset.group] = Number(btn.dataset.score || 92);
    });
    const ring = document.getElementById('compatRingArc');
    const scoreEl = document.getElementById('compatScoreText');
    const tierEl = document.getElementById('compatTierTitle');
    const noteEl = document.getElementById('compatInsightNote');

    const INSIGHTS = {
      high: 'Strong multi-generational harmony: our verified families with similar background and flexible career goals match cleanly in Mumbai, Pune & metro hubs.',
      balanced: 'Warm modern-traditional balance: prioritize verified profiles with open family values and shared cultural milestones.',
      flexible: 'Adaptive metropolitan outlook: our AI & RM team can blend regional roots with cosmopolitan city preferences.'
    };

    function recalc() {
      const avg = Math.round((state.cultural + state.family + state.lifestyle + state.relocation) / 4);
      if (scoreEl) scoreEl.textContent = avg + '%';
      if (ring) {
        const circ = 2 * Math.PI * 32;
        ring.style.strokeDasharray = circ.toFixed(1);
        ring.style.strokeDashoffset = (circ * (1 - avg / 100)).toFixed(1);
      }
      if (tierEl && noteEl) {
        if (avg >= 93) {
          tierEl.textContent = 'Divine Harmony Profile';
          noteEl.textContent = INSIGHTS.high;
        } else if (avg >= 87) {
          tierEl.textContent = 'Balanced Family Saath';
          noteEl.textContent = INSIGHTS.balanced;
        } else {
          tierEl.textContent = 'Modern Open Match';
          noteEl.textContent = INSIGHTS.flexible;
        }
      }
    }

    panel.querySelectorAll('.compat-opt').forEach(btn => {
      btn.addEventListener('click', () => {
        const grp = btn.dataset.group;
        panel.querySelectorAll(`.compat-opt[data-group="${grp}"]`).forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state[grp] = Number(btn.dataset.score || 90);
        recalc();
      });
    });

    recalc();
  }

  /* ---------- Quick Match Interactive Swipe Discovery Card ---------- */
  async function initSwipeDeck() {
    const card = document.getElementById('swipeDeckCard');
    if (!card || !window.TS_API) return;
    let profiles = [];
    let idx = 0;

    try {
      const res = await window.TS_API.getFeaturedProfiles({ gender: 'all' });
      profiles = res.profiles || [];
    } catch (e) {}
    if (!profiles.length) return;

    const photo = card.querySelector('[data-sw-photo]');
    const badge = card.querySelector('[data-sw-badge]');
    const nameEl = card.querySelector('[data-sw-name]');
    const cityEl = card.querySelector('[data-sw-city]');
    const eduEl = card.querySelector('[data-sw-edu]');
    const occEl = card.querySelector('[data-sw-occ]');
    const aboutEl = card.querySelector('[data-sw-about]');
    const countEl = document.getElementById('swipeCounter');

    function renderCard() {
      const p = profiles[idx];
      if (!p) return;
      photo.src = p.profile_photo;
      photo.alt = p.firstName;
      badge.textContent = `${p.roleTag} · ${p.religion}`;
      nameEl.textContent = `${p.firstName}, ${p.age}`;
      cityEl.textContent = `${p.city}, ${p.state} · ${p.height}`;
      eduEl.textContent = p.education;
      occEl.textContent = p.occupation;
      aboutEl.textContent = p.about || 'Verified matrimonial profile.';
      if (countEl) countEl.textContent = `${idx + 1} / ${profiles.length}`;
    }

    function advance(dirClass) {
      card.classList.add(dirClass);
      setTimeout(() => {
        idx = (idx + 1) % profiles.length;
        renderCard();
        card.classList.remove(dirClass);
      }, 240);
    }

    document.getElementById('swipePassBtn')?.addEventListener('click', () => advance('exit-left'));
    document.getElementById('swipeInfoBtn')?.addEventListener('click', () => {
      if (profiles[idx]) openProfileModal(profiles[idx]);
    });
    document.getElementById('swipeLikeBtn')?.addEventListener('click', async () => {
      const cur = profiles[idx];
      try {
        const r = await window.TS_API.expressInterest(cur.id);
        showToast(r.alreadySent ? `Interest already sent to ${cur.firstName}.` : `Interest expressed in ${cur.firstName}!`);
        advance('exit-right');
      } catch (err) {
        showToast('Sign in or register free to send Express Interest.', true);
        advance('exit-right');
      }
    });

    renderCard();
  }
})();
