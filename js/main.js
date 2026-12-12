/* =========================================================
   Tujhi Saath — Core Site Interactions & Form Wiring
   ========================================================= */
(function () {
  'use strict';

  const DEFAULT_WA = '919833194169';
  const WA_MSG = 'Namaste Tujhi Saath, I would like to know more about your matrimonial services.';

  const STORIES = [
    {
      couple: 'Aarti & Rohan',
      route: 'Pune to Mumbai',
      quote: 'Tujhi Saath made our families feel safe from day one. Every detail was verified, our parents spoke comfortably, and we found our lifelong Saath within three months.',
      date: 'Married Nov 2025',
      image: 'assets/images/real/hero-fireworks-couple.jpg'
    },
    {
      couple: 'Snehal & Omkar',
      route: 'Kolhapur to Pune',
      quote: 'The assisted relationship manager understood our cultural preferences and family expectations effortlessly. Forever grateful to the entire Tujhi Saath team.',
      date: 'Married Feb 2026',
      image: 'assets/images/real/couple-rose-petals.jpg'
    },
    {
      couple: 'Neha & Pranav',
      route: 'Nashik to Bengaluru',
      quote: 'Privacy and genuine ID verification were our biggest priorities. Meeting through Tujhi Saath felt as warm and trustworthy as a family introduction.',
      date: 'Married May 2026',
      image: 'assets/images/real/couple-outdoors.jpg'
    }
  ];

  function esc(s) {
    return window.TS_API ? window.TS_API.escapeHtml(s) : String(s || '');
  }

  function getTargetMatchGender(user) {
    if (!user || user.role !== 'user') return '';
    const pf = String((user.profile && user.profile.profile_for) || '').trim().toLowerCase();
    if (pf === 'groom' || pf === 'male') return 'bride';
    if (pf === 'bride' || pf === 'female') return 'groom';
    return '';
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
    initStoryCarousel();
    initGenericForms();
    initRegister();
    initLogin();
    initLoginModalTriggers();
    initPasswordToggles();
    if (window.TS_API && window.TS_API.STORAGE_KEY) {
      window.addEventListener('storage', e => {
        if (e.key === window.TS_API.STORAGE_KEY) hydratePublicSettings();
      });
    }
  });

  let cachedPublicSettings = {};
  let cachedSessionUser = null;
  let cachedMembership = null;

  function formatWaDisplay(cleanDigits) {
    const d = String(cleanDigits || DEFAULT_WA).replace(/[^0-9]/g, '');
    if (d.length === 12 && d.startsWith('91')) {
      return `+91 ${d.slice(2, 7)} ${d.slice(7)}`;
    }
    return d ? `+${d}` : '+91 98331 94169';
  }

  function applyWhatsApp(waNum) {
    const clean = String(waNum || DEFAULT_WA).replace(/[^0-9]/g, '') || DEFAULT_WA;
    const url = `https://wa.me/${clean}?text=${encodeURIComponent(WA_MSG)}`;
    const display = formatWaDisplay(clean);
    document.querySelectorAll('[data-wa]').forEach(a => {
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener';
    });
    document.querySelectorAll('[data-cfg="whatsappDisplay"]').forEach(el => {
      el.textContent = display;
    });
  }

  async function hydratePublicSettings() {
    applyWhatsApp(DEFAULT_WA);
    if (!window.TS_API) return;
    try {
      const res = await window.TS_API.getPublicConfig();
      const s = res.settings || {};
      cachedPublicSettings = s;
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
        cachedSessionUser = me.user;
        cachedMembership = me.membership || null;
        if (Array.isArray(cachedPublicSettings.plans)) renderPlans(cachedPublicSettings.plans);
        const ctaBox = document.getElementById('navAuthCta');
        if (ctaBox) {
          const dest = me.user.role === 'super_admin' ? 'admin.html' : 'dashboard.html';
          const label = me.user.role === 'super_admin' ? 'Super Admin' : 'My Dashboard';
          ctaBox.innerHTML = `<a href="${dest}" class="btn btn-ts btn-sm"><i class="bi bi-speedometer2 me-1"></i>${label}</a>`;
        }
        const targetGender = getTargetMatchGender(me.user);
        const heroGenderSel = document.querySelector('#heroSearchForm select[name="gender"]');
        if (heroGenderSel && targetGender) {
          heroGenderSel.innerHTML = targetGender === 'bride'
            ? '<option value="bride" selected>Bride</option>'
            : '<option value="groom" selected>Groom</option>';
        }
        // Pre-fill inquiry forms when user is signed in
        document.querySelectorAll('form.ts-form[data-endpoint="inquiry"]').forEach(f => {
          const nInp = f.querySelector('[name="name"]');
          const pInp = f.querySelector('[name="phone"]');
          const eInp = f.querySelector('[name="email"]');
          if (nInp && !nInp.value && me.user.profile?.full_name) nInp.value = me.user.profile.full_name;
          if (pInp && !pInp.value && me.user.mobile) pInp.value = me.user.mobile;
          if (eInp && !eInp.value && me.user.email) eInp.value = me.user.email;
        });
      }
    } catch (e) {}
  }

  function renderPlans(plans) {
    const grid = document.getElementById('membershipGrid');
    if (!grid) return;
    const activePlan = cachedSessionUser && cachedSessionUser.role === 'user'
      ? (cachedSessionUser.membershipPlan || 'Basic')
      : '';
    const pendingReq = cachedMembership && cachedMembership.latestRequest && cachedMembership.latestRequest.status === 'pending'
      ? cachedMembership.latestRequest
      : null;

    grid.innerHTML = plans.map((p, idx) => {
      const feat = idx === 1;
      const btnCls = feat ? 'btn-gold' : (p.id === 'assisted' ? 'btn-ts' : 'btn-ts-outline');
      const isCurrent = activePlan && activePlan.toLowerCase() === String(p.name || '').toLowerCase();
      const isPendingThis = pendingReq && pendingReq.plan && pendingReq.plan.toLowerCase() === String(p.name || '').toLowerCase();
      const items = (p.features || []).map(f => `<li><i class="bi bi-check2"></i>${esc(f)}</li>`).join('');

      let tagHtml = p.badge ? `<span class="tag">${esc(p.badge)}</span>` : '';
      if (isCurrent) tagHtml = '<span class="tag" style="background:#198754;color:#fff;">ACTIVE PLAN</span>';

      let ctaHtml = '';
      if (isCurrent) {
        ctaHtml = `<a href="dashboard.html" class="btn ${btnCls} w-100"><i class="bi bi-check-circle me-1"></i>Open My Dashboard</a>`;
      } else if (isPendingThis) {
        ctaHtml = `<button type="button" class="btn ${btnCls} w-100" data-plan-action="${esc(p.name)}"><i class="bi bi-hourglass-split me-1"></i>Upgrade Requested</button>`;
      } else if (p.id === 'basic') {
        ctaHtml = activePlan
          ? `<a href="dashboard.html" class="btn ${btnCls} w-100">Included in Account</a>`
          : `<a href="register.html" class="btn ${btnCls} w-100">${esc(p.cta || 'Register Free')}</a>`;
      } else {
        const label = activePlan ? `Upgrade to ${p.name}` : (p.cta || 'Enquire Now');
        ctaHtml = `<a href="inquiry.html?plan=${encodeURIComponent(p.name)}" class="btn ${btnCls} w-100" data-plan-action="${esc(p.name)}">${esc(label)}</a>`;
      }

      return `
        <div class="col-md-4" data-reveal data-delay="${idx * 100}">
          <div class="plan ${feat ? 'featured' : ''}" data-tilt="5">
            ${tagHtml}
            <h3>${esc(p.name)}</h3>
            <div class="price">${esc(p.price)}</div>
            ${p.validity ? `<div class="small mb-3 ${feat ? 'text-white-50' : 'text-muted'}">${esc(p.validity)}</div>` : ''}
            <ul>${items}</ul>
            ${ctaHtml}
          </div>
        </div>`;
    }).join('');
    grid.querySelectorAll('[data-reveal]').forEach(el => el.classList.add('in'));
  }

  function openPlanRequestModal(planName = 'Premium') {
    const plans = Array.isArray(cachedPublicSettings.plans) ? cachedPublicSettings.plans : [
      { id: 'premium', name: 'Premium', badge: 'POPULAR', price: '₹1,999', validity: '6 Months', features: ['Everything in Basic plan', 'Unlock verified contact details', 'Unlimited Express Interest & messaging', 'Priority spotlight placement'] },
      { id: 'assisted', name: 'Assisted', badge: 'CONCIERGE', price: '₹7,999', validity: '12 Months (Personal RM)', features: ['Everything in Premium plan', 'Dedicated relationship manager', 'Hand-curated family matches', 'Personal meeting & call coordination'] }
    ];
    let modalEl = document.getElementById('tsPlanRequestModal');
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.className = 'modal fade';
      modalEl.id = 'tsPlanRequestModal';
      modalEl.tabIndex = -1;
      modalEl.setAttribute('aria-hidden', 'true');
      modalEl.innerHTML = `
        <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable" style="max-width:540px">
          <div class="modal-content border-0 rounded-4 overflow-hidden">
            <div class="p-4 text-white" style="background:linear-gradient(135deg,#6E2234,#340B15);">
              <div class="d-flex justify-content-between align-items-start gap-2">
                <div>
                  <span class="badge bg-warning text-dark rounded-pill mb-2" id="pmBadge">MEMBERSHIP PLAN</span>
                  <div class="d-flex align-items-baseline gap-2 flex-wrap">
                    <h4 class="text-white mb-0" id="pmTitle">Premium Plan</h4>
                    <span class="fs-4 fw-bold text-warning" id="pmPrice">₹1,999</span>
                  </div>
                  <div class="small text-white-50 mt-1" id="pmValidity">6 Months</div>
                </div>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
              </div>
            </div>
            <div class="modal-body p-4">
              <ul class="list-unstyled small mb-3 bg-light p-3 rounded-3" id="pmFeatures"></ul>

              <div class="seg mb-3" id="pmModeSwitch">
                <input type="radio" name="pmMode" id="pmModePay" value="checkout" checked><label for="pmModePay"><i class="bi bi-credit-card me-1"></i>Pay &amp; Activate</label>
                <input type="radio" name="pmMode" id="pmModeReq" value="request"><label for="pmModeReq"><i class="bi bi-telephone me-1"></i>Request Callback</label>
              </div>

              <form id="pmRequestForm" novalidate>
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label small">Selected Plan *</label>
                    <select name="plan" class="form-select" required>
                      <option value="Premium">Premium — ₹1,999 (6 Months)</option>
                      <option value="Assisted">Assisted — ₹7,999 (12 Months)</option>
                    </select>
                  </div>
                  <div class="col-md-6" id="pmPayMethodCol">
                    <label class="form-label small">Payment Method *</label>
                    <select name="paymentMethod" class="form-select">
                      <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                      <option value="Card">Debit / Credit Card</option>
                      <option value="NetBanking">NetBanking</option>
                    </select>
                  </div>
                  <div class="col-md-6 d-none" id="pmContactMethodCol">
                    <label class="form-label small">Preferred Contact *</label>
                    <select name="preferredContact" class="form-select">
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="Phone Call">Phone Call</option>
                      <option value="Email">Email</option>
                      <option value="Mumbai Office Visit">Mumbai Office Visit</option>
                    </select>
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small">Full Name *</label>
                    <input name="name" class="form-control" required minlength="2">
                    <div class="invalid-feedback">Name required.</div>
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small">Mobile Number *</label>
                    <input name="phone" type="tel" class="form-control" required pattern="[0-9+\\s-]{10,15}" placeholder="+91 98...">
                    <div class="invalid-feedback">Valid 10-digit number required.</div>
                  </div>
                  <div class="col-12">
                    <label class="form-label small">Email Address *</label>
                    <input name="email" type="email" class="form-control" required>
                    <div class="invalid-feedback">Valid email required.</div>
                  </div>
                  <div class="col-12 d-none" id="pmNotesWrap">
                    <label class="form-label small">Requirements / Notes</label>
                    <textarea name="message" rows="2" class="form-control" placeholder="Preferred callback time or family preferences..."></textarea>
                  </div>
                </div>

                <div class="p-3 rounded-3 border bg-light small mt-3" id="pmOrderSummary">
                  <div class="d-flex justify-content-between mb-1"><span>Plan Total</span><strong id="pmSummaryPrice">₹1,999</strong></div>
                  <div class="d-flex justify-content-between text-muted"><span>Validity</span><span id="pmSummaryValidity">6 Months</span></div>
                  <div class="text-muted mt-2" style="font-size:0.75rem;"><i class="bi bi-info-circle me-1"></i>Preview Checkout: simulates payment &amp; activates plan without live billing.</div>
                </div>

                <div class="mt-3 d-none" id="pmStatusBox"></div>
                <div class="d-grid gap-2 mt-3" id="pmActionsBox">
                  <button type="submit" class="btn btn-ts" id="pmSubmitBtn"><i class="bi bi-lock-fill me-1"></i>Pay &amp; Activate Plan</button>
                  <a href="#" target="_blank" rel="noopener" class="btn btn-outline-success btn-sm" id="pmWaLink"><i class="bi bi-whatsapp me-1"></i>Chat Directly on WhatsApp</a>
                </div>
              </form>
            </div>
          </div>
        </div>`;
      document.body.appendChild(modalEl);

      const pmForm = modalEl.querySelector('#pmRequestForm');
      const getSelectedMode = () => (modalEl.querySelector('#pmModeReq')?.checked ? 'request' : 'checkout');
      const syncPlanPreview = (selectedName) => {
        const chosen = plans.find(x => String(x.name).toLowerCase() === String(selectedName).toLowerCase()) || plans[1] || plans[0];
        const priceTxt = chosen.price || (chosen.name === 'Assisted' ? '₹7,999' : '₹1,999');
        const valTxt = chosen.validity || (chosen.name === 'Assisted' ? '12 Months (Personal RM)' : '6 Months');
        modalEl.querySelector('#pmTitle').textContent = `${chosen.name} Plan`;
        modalEl.querySelector('#pmPrice').textContent = priceTxt;
        modalEl.querySelector('#pmBadge').textContent = chosen.badge || 'MEMBERSHIP PLAN';
        modalEl.querySelector('#pmValidity').textContent = valTxt;
        modalEl.querySelector('#pmSummaryPrice').textContent = priceTxt;
        modalEl.querySelector('#pmSummaryValidity').textContent = valTxt;
        modalEl.querySelector('#pmFeatures').innerHTML = (chosen.features || [])
          .map(f => `<li class="mb-1"><i class="bi bi-check-circle-fill text-success me-2"></i>${esc(f)}</li>`)
          .join('');
        const isCheckout = getSelectedMode() === 'checkout';
        modalEl.querySelector('#pmPayMethodCol').classList.toggle('d-none', !isCheckout);
        modalEl.querySelector('#pmOrderSummary').classList.toggle('d-none', !isCheckout);
        modalEl.querySelector('#pmContactMethodCol').classList.toggle('d-none', isCheckout);
        modalEl.querySelector('#pmNotesWrap').classList.toggle('d-none', isCheckout);
        const subBtn = modalEl.querySelector('#pmSubmitBtn');
        subBtn.innerHTML = isCheckout
          ? `<i class="bi bi-lock-fill me-1"></i>Pay ${esc(priceTxt)} &amp; Activate ${esc(chosen.name)}`
          : `<i class="bi bi-telephone-outbound me-1"></i>Submit ${esc(chosen.name)} Callback Request`;
        const waDigits = String(cachedPublicSettings.whatsapp || DEFAULT_WA).replace(/[^0-9]/g, '') || DEFAULT_WA;
        const waText = `Namaste Tujhi Saath, I would like to activate the ${chosen.name} plan (${priceTxt}).`;
        modalEl.querySelector('#pmWaLink').href = `https://wa.me/${waDigits}?text=${encodeURIComponent(waText)}`;
      };

      pmForm.querySelector('select[name="plan"]').addEventListener('change', e => syncPlanPreview(e.target.value));
      modalEl.querySelectorAll('input[name="pmMode"]').forEach(r => r.addEventListener('change', () => {
        syncPlanPreview(pmForm.querySelector('select[name="plan"]').value);
      }));
      pmForm._syncPlanPreview = syncPlanPreview;

      pmForm.addEventListener('submit', async e => {
        e.preventDefault();
        if (!pmForm.checkValidity()) { pmForm.classList.add('was-validated'); return; }
        const btn = modalEl.querySelector('#pmSubmitBtn');
        const statusBox = modalEl.querySelector('#pmStatusBox');
        const mode = getSelectedMode();
        btn.disabled = true;
        try {
          const payload = Object.fromEntries(new FormData(pmForm).entries());
          if (mode === 'checkout') {
            const res = await window.TS_API.checkoutMembership(payload);
            showToast(res.activated
              ? `${payload.plan} plan activated! Reference: ${res.paymentId}`
              : `Payment ref ${res.paymentId} recorded! Sign in or register to activate.`);
            if (statusBox) {
              statusBox.classList.remove('d-none');
              statusBox.innerHTML = res.activated
                ? `<div class="alert alert-success small py-2 mb-0"><strong>${esc(payload.plan)} Activated (${esc(res.amount)})!</strong> Payment Ref: <code>${esc(res.paymentId)}</code>. <a href="dashboard.html" class="fw-semibold">Open Member Dashboard</a> to view unlocked contacts &amp; messaging.</div>`
                : `<div class="alert alert-info small py-2 mb-0"><strong>Checkout Recorded (${esc(res.amount)})!</strong> Ref: <code>${esc(res.paymentId)}</code>. <a href="register.html?email=${encodeURIComponent(payload.email)}&name=${encodeURIComponent(payload.name)}&mobile=${encodeURIComponent(payload.phone)}" class="fw-semibold">Register</a> or <a href="login.html" class="fw-semibold">Login</a> so Super Admin can link &amp; activate your plan.</div>`;
            }
          } else {
            await window.TS_API.submitMembershipRequest(payload);
            showToast(`${payload.plan} plan request submitted! Our coordinator will reach out shortly.`);
            if (statusBox) {
              statusBox.classList.remove('d-none');
              statusBox.innerHTML =
                `<div class="alert alert-success small py-2 mb-0">` +
                `<strong>Request Logged!</strong> Our Mumbai team has received your <strong>${esc(payload.plan)}</strong> request via <strong>${esc(payload.preferredContact)}</strong>.` +
                `</div>`;
            }
          }
          try {
            const me = await window.TS_API.getMe();
            if (me && me.user) {
              cachedSessionUser = me.user;
              cachedMembership = me.membership || null;
              if (Array.isArray(cachedPublicSettings.plans)) renderPlans(cachedPublicSettings.plans);
              if (window.location.pathname.toLowerCase().includes('dashboard.html')) {
                setTimeout(() => window.location.reload(), 650);
              }
            }
          } catch (err) {}
        } catch (err) {
          showToast(err.message || 'Unable to process request.', true);
        } finally {
          btn.disabled = false;
        }
      });
    }

    const pmForm = modalEl.querySelector('#pmRequestForm');
    modalEl.querySelector('#pmStatusBox').classList.add('d-none');
    pmForm.classList.remove('was-validated');
    const chosenName = String(planName).toLowerCase() === 'assisted' ? 'Assisted' : 'Premium';
    pmForm.querySelector('select[name="plan"]').value = chosenName;
    if (cachedSessionUser) {
      if (cachedSessionUser.profile?.full_name) pmForm.querySelector('input[name="name"]').value = cachedSessionUser.profile.full_name;
      if (cachedSessionUser.mobile) pmForm.querySelector('input[name="phone"]').value = cachedSessionUser.mobile;
      if (cachedSessionUser.email) pmForm.querySelector('input[name="email"]').value = cachedSessionUser.email;
    }
    pmForm._syncPlanPreview(chosenName);
    if (window.bootstrap) bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
  window.tsOpenPlanModal = openPlanRequestModal;

  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-plan-action]');
    if (!trigger) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    const openModal = trigger.closest('.modal.show');
    if (openModal && window.bootstrap) {
      bootstrap.Modal.getOrCreateInstance(openModal).hide();
    }
    openPlanRequestModal(trigger.dataset.planAction || 'Premium');
  });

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
  function initHeroSearchRedirect() {
    const heroForm = document.getElementById('heroSearchForm');
    if (!heroForm || document.getElementById('featuredMatchesGrid')) return;
    heroForm.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(heroForm);
      const ageRange = String(fd.get('ageRange') || '21-35').split('-');
      const params = new URLSearchParams({
        gender: String(fd.get('gender') || 'all'),
        minAge: String(ageRange[0] || 21),
        maxAge: String(ageRange[1] || 35),
        religion: String(fd.get('religion') || 'Any'),
        city: String(fd.get('city') || '').trim()
      });
      window.location.href = 'matches.html?' + params.toString();
    });
  }

  async function initFeaturedMatches() {
    initHeroSearchRedirect();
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

  /* ---------- Guided Onboarding + 6-Step Matrimony Registration ---------- */
  function initRegister() {
    const form = document.getElementById('regForm');
    if (!form) return;
    const panes = [...form.querySelectorAll('.step-pane')];
    const sts = [...document.querySelectorAll('.stepper .st')];
    const bar = document.querySelector('.stepper .bar');
    let cur = 0;

    // Onboarding state (Screenshots 2, 3, 4)
    const step1El = document.getElementById('onboardStep1');
    const step2El = document.getElementById('onboardStep2');
    const formWrapEl = document.getElementById('regFormWrap');
    const genderWrapEl = document.getElementById('genderRevealWrap');
    const nextBtn = document.getElementById('onboardNextBtn');
    const backBtn1 = document.getElementById('onboardBack1');
    const proceedBtn = document.getElementById('onboardProceedBtn');
    const biodataPanel = document.getElementById('biodataAiPanel');
    const biodataDropzone = document.getElementById('biodataDropzone');
    const biodataFileInput = document.getElementById('biodataFileInput');
    const biodataStatusBox = document.getElementById('biodataStatusBox');
    const togglePasteBtn = document.getElementById('toggleBiodataPasteBtn');
    const pasteWrap = document.getElementById('biodataPasteWrap');
    const pasteTextEl = document.getElementById('biodataPasteText');
    const extractPasteBtn = document.getElementById('extractPasteBtn');

    let selectedChoice = '';
    let selectedCreatedBy = '';
    let selectedGender = '';
    let selectedOption = 'manual';
    const biodataMeta = {
      source: 'manual',
      documentName: '',
      documentData: '',
      autofillCount: 0
    };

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
      let firstInvalidFile = false;
      els.forEach(el => {
        if (el.type === 'file') {
          const box = el.previousElementSibling;
          const okFile = el.checkValidity();
          if (box && box.classList.contains('upload-box')) box.classList.toggle('is-invalid', !okFile);
          if (!okFile) firstInvalidFile = true;
        }
      });
      const ok = els.every(el => el.checkValidity());
      p.classList.add('was-validated');
      if (!ok && firstInvalidFile) {
        showToast('Please upload the required profile photo and ID document before submitting.', true);
      }
      return ok;
    };

    form.querySelector('[data-next]').addEventListener('click', () => { if (validPane(panes[cur])) show(cur + 1); });
    form.querySelector('[data-prev]').addEventListener('click', () => show(cur - 1));

    const pw = form.querySelector('#pw'), pw2 = form.querySelector('#pw2');
    const chk = () => pw2.setCustomValidity(pw.value === pw2.value ? '' : 'Passwords do not match');
    pw.addEventListener('input', chk);
    pw2.addEventListener('input', chk);

    form.querySelectorAll('input[name=profile_for]').forEach(r => r.addEventListener('change', () => {
      if (!r.checked) return;
      document.querySelectorAll('[data-who]').forEach(el => { el.textContent = r.value === 'bride' ? 'Bride' : 'Groom'; });
    }));

    const fields = [...form.querySelectorAll('input:not([type=radio]):not([type=checkbox]):not([type=hidden]):not(.hp),select,textarea')];
    const pct = document.querySelector('.completion .progress-bar'), pctT = document.querySelector('.completion b');
    const upd = () => {
      const filled = fields.filter(f => f.type === 'file' ? f.files.length : f.value.trim()).length;
      const v = Math.round(filled / fields.length * 100);
      if (pct) pct.style.width = v + '%';
      if (pctT) pctT.textContent = v + '%';
    };
    form.addEventListener('input', upd);
    form.addEventListener('change', upd);

    // Pre-fill URL query parameters (e.g. from OTP unregistered handoff or Continue with Google)
    const qs = new URLSearchParams(window.location.search);
    const qsEmail = (qs.get('email') || '').trim();
    const qsName = (qs.get('name') || '').trim();
    if (qsEmail) {
      const el = form.querySelector('input[name="email"]');
      if (el) el.value = qsEmail;
      const userEl = form.querySelector('input[name="username"]');
      if (userEl && !userEl.value) {
        const cleanPrefix = qsEmail.split('@')[0].replace(/[^A-Za-z0-9_]/g, '_').replace(/^_+|_+$/g, '');
        if (cleanPrefix.length >= 4) userEl.value = cleanPrefix.slice(0, 20);
      }
    }
    if (qsName) {
      const el = form.querySelector('input[name="full_name"]');
      if (el) el.value = qsName;
    }
    if (qs.get('mobile')) {
      const el = form.querySelector('input[name="mobile"]');
      if (el) el.value = qs.get('mobile').replace(/\D/g, '').slice(-10);
    }
    if (qs.get('cc')) {
      const el = form.querySelector('input[name="country_code"]');
      if (el) el.value = qs.get('cc');
    }
    if (qs.get('via') === 'google') {
      const gcBanner = document.getElementById('googleConnectedBanner');
      const gcIdent = document.getElementById('gcBannerIdentity');
      if (gcBanner && gcIdent && qsEmail) {
        gcIdent.textContent = qsName ? `${qsName} (${qsEmail})` : qsEmail;
        gcBanner.classList.remove('d-none');
      }
      showToast('Google email verified — complete your matrimonial profile below.');
    }

    // Guided Onboarding Step 1 -> Step 2 -> Step 3 wiring
    if (step1El && step2El && formWrapEl) {
      const refreshStep1Button = () => {
        const ready = Boolean(selectedChoice && selectedGender);
        nextBtn.disabled = !ready;
        nextBtn.classList.toggle('is-ready', ready);
      };

      const setGenderCard = (genderVal) => {
        selectedGender = genderVal || '';
        step1El.querySelectorAll('[data-gender-choice]').forEach(c => {
          c.classList.toggle('active', c.dataset.genderChoice === selectedGender);
        });
        refreshStep1Button();
      };

      step1El.querySelectorAll('[data-pf-choice]').forEach(chip => {
        chip.addEventListener('click', () => {
          step1El.querySelectorAll('[data-pf-choice]').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          selectedChoice = chip.dataset.pfChoice || '';
          selectedCreatedBy = chip.dataset.createdBy || 'Self';
          genderWrapEl?.classList.remove('d-none');
          const autoGender = chip.dataset.autoGender || '';
          if (autoGender) setGenderCard(autoGender);
          else refreshStep1Button();
        });
      });

      step1El.querySelectorAll('[data-gender-choice]').forEach(card => {
        card.addEventListener('click', () => setGenderCard(card.dataset.genderChoice));
      });

      nextBtn?.addEventListener('click', () => {
        if (!selectedChoice || !selectedGender) return;
        step1El.classList.add('d-none');
        step2El.classList.remove('d-none');
        try { history.replaceState(null, '', window.location.pathname + window.location.search + '#registration-option'); } catch (e) {}
        step2El.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });

      backBtn1?.addEventListener('click', () => {
        step2El.classList.add('d-none');
        step1El.classList.remove('d-none');
        try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) {}
        step1El.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });

      step2El.querySelectorAll('[data-reg-option]').forEach(opt => {
        opt.addEventListener('click', () => {
          step2El.querySelectorAll('[data-reg-option]').forEach(o => o.classList.remove('active'));
          opt.classList.add('active');
          selectedOption = opt.dataset.regOption === 'biodata' ? 'biodata' : 'manual';
          biodataPanel?.classList.toggle('d-none', selectedOption !== 'biodata');
        });
      });

      const applyAutofillToForm = (parsed) => {
        form.querySelectorAll('.autofilled-field').forEach(el => el.classList.remove('autofilled-field'));
        let count = 0;
        const matchedLabels = [];
        const labelMap = {
          full_name: 'Name', dob: 'DOB', height: 'Height', marital_status: 'Marital Status',
          mother_tongue: 'Mother Tongue', diet: 'Diet', city: 'City', state: 'State',
          religion: 'Religion', caste: 'Caste', gotra: 'Gotra', rashi: 'Rashi',
          education: 'Education', degree: 'Degree', occupation: 'Occupation',
          company: 'Company', income: 'Income', father_name: 'Father', mother_name: 'Mother',
          native_place: 'Native Place', email: 'Email', mobile: 'Mobile'
        };
        Object.entries(parsed || {}).forEach(([field, val]) => {
          if (val === undefined || val === null || String(val).trim() === '') return;
          const el = form.querySelector(`[name="${field}"]`);
          if (!el) return;
          el.value = String(val);
          if (el.value === String(val)) {
            el.classList.add('autofilled-field');
            count++;
            if (labelMap[field]) matchedLabels.push(labelMap[field]);
          }
        });
        biodataMeta.autofillCount = count;
        if (count > 0) biodataMeta.source = 'ai_autofill';
        upd();
        return { count, matchedLabels };
      };

      const showBiodataStatus = (html, isError) => {
        if (!biodataStatusBox) return;
        biodataStatusBox.classList.remove('d-none');
        biodataStatusBox.innerHTML = `<div class="alert ${isError ? 'alert-warning' : 'alert-success'} py-2 px-3 mb-0 small">${html}</div>`;
      };

      const processBiodataFile = async (file) => {
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
          showBiodataStatus('File exceeds 5 MB limit. Please upload a smaller PDF or image.', true);
          return;
        }
        biodataMeta.documentName = file.name;
        biodataMeta.source = 'ai_autofill';
        showBiodataStatus('<span class="spinner-border spinner-border-sm me-2"></span>Analyzing biodata for AI autofill...', false);

        if (file.type === 'application/pdf' || file.type.startsWith('image/')) {
          biodataMeta.documentData = await fileToCompactDataUrl(file, false);
        } else {
          biodataMeta.documentData = '';
        }

        if (!window.TS_BIODATA) {
          showBiodataStatus(`Attached <strong>${esc(file.name)}</strong>. Click Proceed to review and complete your profile.`, false);
          return;
        }

        try {
          const res = await window.TS_BIODATA.extractTextFromFile(file, msg => {
            showBiodataStatus(`<span class="spinner-border spinner-border-sm me-2"></span>${esc(msg)}`, false);
          });
          const parsed = window.TS_BIODATA.parseBiodataText(res.text || '');
          const { count, matchedLabels } = applyAutofillToForm(parsed);
          if (count > 0) {
            const tags = matchedLabels.slice(0, 6).map(l => `<span class="badge text-bg-light border me-1">${esc(l)}</span>`).join('');
            showBiodataStatus(
              `<i class="bi bi-stars me-1"></i><strong>${count} field(s) auto-filled</strong> from ${esc(file.name)}!<div class="mt-1">${tags}</div>`,
              false
            );
          } else {
            showBiodataStatus(
              `<i class="bi bi-paperclip me-1"></i>Attached <strong>${esc(file.name)}</strong>. Automatic text could not be extracted from this file — you can paste biodata text below for instant autofill, or click <strong>Proceed</strong> to enter details.`,
              true
            );
          }
        } catch (err) {
          showBiodataStatus(
            `Attached <strong>${esc(file.name)}</strong>. You can paste biodata text below or click <strong>Proceed</strong> to enter details.`,
            true
          );
        }
      };

      biodataDropzone?.addEventListener('click', () => biodataFileInput?.click());
      biodataDropzone?.addEventListener('dragover', e => {
        e.preventDefault();
        biodataDropzone.classList.add('dragover');
      });
      biodataDropzone?.addEventListener('dragleave', () => biodataDropzone.classList.remove('dragover'));
      biodataDropzone?.addEventListener('drop', e => {
        e.preventDefault();
        biodataDropzone.classList.remove('dragover');
        if (e.dataTransfer?.files?.[0]) processBiodataFile(e.dataTransfer.files[0]);
      });
      biodataFileInput?.addEventListener('change', () => {
        if (biodataFileInput.files?.[0]) processBiodataFile(biodataFileInput.files[0]);
      });

      togglePasteBtn?.addEventListener('click', () => {
        pasteWrap?.classList.toggle('d-none');
      });

      extractPasteBtn?.addEventListener('click', () => {
        const raw = (pasteTextEl?.value || '').trim();
        if (!raw || !window.TS_BIODATA) {
          showToast('Please paste some biodata text first.', true);
          return;
        }
        const parsed = window.TS_BIODATA.parseBiodataText(raw);
        const { count, matchedLabels } = applyAutofillToForm(parsed);
        if (count > 0) {
          const tags = matchedLabels.slice(0, 6).map(l => `<span class="badge text-bg-light border me-1">${esc(l)}</span>`).join('');
          showBiodataStatus(`<i class="bi bi-stars me-1"></i><strong>${count} field(s) auto-filled</strong> from pasted text!<div class="mt-1">${tags}</div>`, false);
        } else {
          showBiodataStatus('Could not detect labeled fields (try lines like "Name: ...", "DOB: ...", "City: ...").', true);
        }
      });

      proceedBtn?.addEventListener('click', () => {
        if (selectedOption === 'biodata' && !biodataMeta.documentName && biodataMeta.autofillCount === 0) {
          showToast('Please upload your biodata or paste biodata text, or choose "Enter details manually".', true);
          biodataDropzone?.scrollIntoView({ block: 'center', behavior: 'smooth' });
          return;
        }

        // Sync selected gender & created_by into #regForm
        const targetRadio = form.querySelector(`input[name="profile_for"][value="${selectedGender}"]`);
        if (targetRadio) {
          targetRadio.checked = true;
          targetRadio.dispatchEvent(new Event('change'));
        }
        const cbSel = form.querySelector('select[name="created_by"]');
        if (cbSel && selectedCreatedBy) cbSel.value = selectedCreatedBy;

        const sumWhoEl = document.getElementById('regSummaryWho');
        if (sumWhoEl) sumWhoEl.textContent = selectedChoice || 'Myself';
        const afBadge = document.getElementById('regAutofillBadge');
        const afCount = document.getElementById('regAutofillCount');
        if (afBadge && afCount) {
          afBadge.classList.toggle('d-none', biodataMeta.autofillCount <= 0);
          afCount.textContent = String(biodataMeta.autofillCount);
        }

        step2El.classList.add('d-none');
        formWrapEl.classList.remove('d-none');
        try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) {}
        upd();
        show(0, true);
      });

      document.getElementById('regChangeSetupBtn')?.addEventListener('click', () => {
        formWrapEl.classList.add('d-none');
        step1El.classList.remove('d-none');
        step1El.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
    }

    upd();

    form.querySelectorAll('input[type=file][data-preview]').forEach(inp => {
      const box = document.querySelector(inp.dataset.preview);
      inp.addEventListener('change', () => {
        const upBox = inp.previousElementSibling;
        if (upBox && upBox.classList.contains('upload-box') && inp.checkValidity()) {
          upBox.classList.remove('is-invalid');
        }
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
        const regVia = (qs.get('via') || '').trim();
        if (regVia) payload.via = regVia;
        payload.biodata_source = biodataMeta.source;
        if (biodataMeta.documentName) payload.biodata_document_name = biodataMeta.documentName;
        if (biodataMeta.documentData) payload.biodata_document_data = biodataMeta.documentData;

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

  /* ---------- Login & Welcome Back Auth Experience ---------- */
  const GOOGLE_SVG =
    '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">' +
    '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>' +
    '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>' +
    '<path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.01 24.01 0 0 0 0 21.56l7.98-6.19z"/>' +
    '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>' +
    '</svg>';

  function bindPasswordToggleIn(scope) {
    scope.querySelectorAll('.pw-toggle').forEach(b => {
      if (b.dataset.bound) return;
      b.dataset.bound = '1';
      b.addEventListener('click', () => {
        const i = b.parentElement.querySelector('input');
        if (!i) return;
        i.type = i.type === 'password' ? 'text' : 'password';
        b.innerHTML = i.type === 'password' ? '<i class="bi bi-eye"></i>' : '<i class="bi bi-eye-slash"></i>';
      });
    });
  }

  function mountWelcomeAuth(mountEl, opts = {}) {
    if (!mountEl) return null;
    const uid = opts.uidPrefix || 'auth';
    const isModal = Boolean(opts.isModal);
    const onForgot = typeof opts.onForgot === 'function' ? opts.onForgot : null;

    mountEl.innerHTML = `
      ${isModal ? '<button type="button" class="welcome-close-btn" data-bs-dismiss="modal" aria-label="Close"><i class="bi bi-x-lg"></i></button>' : ''}
      <div class="text-center mb-3">
        <img src="assets/logo.png" alt="Tujhi Saath" height="46" class="mb-2">
        <h3 class="mb-1 fw-bold" data-auth-title>Welcome back</h3>
        <p class="text-muted small mb-0" data-auth-sub>Enter your details to continue</p>
      </div>

      <!-- VIEW 1: Mobile OTP (Primary) -->
      <div data-auth-pane="mobile">
        <form data-mobile-otp-form novalidate>
          <div class="auth-phone-row mb-3">
            <select name="countryCode" class="form-select auth-cc-select" aria-label="Country code">
              <option value="+91" selected>+91</option>
              <option value="+1">+1</option>
              <option value="+44">+44</option>
              <option value="+971">+971</option>
              <option value="+61">+61</option>
              <option value="+65">+65</option>
            </select>
            <input name="mobile" type="tel" inputmode="numeric" class="form-control" placeholder="Mobile no." required autocomplete="tel-national">
          </div>
          <button type="submit" class="btn-otp-submit" data-otp-btn>Get OTP</button>
          <div class="mt-2 d-none" data-unreg-box="mobile"></div>
        </form>
        <div class="text-center mt-3">
          <button type="button" class="auth-link-btn" data-switch-view="password">Login with Password</button>
        </div>
        <div class="auth-or"><span>Or</span></div>
        <div class="d-grid gap-2">
          <button type="button" class="btn-social-pill" data-switch-view="google">${GOOGLE_SVG}<span>Continue with Google</span></button>
          <button type="button" class="btn-social-pill" data-switch-view="email"><i class="bi bi-envelope-fill text-dark"></i><span>Continue with Email</span></button>
        </div>
      </div>

      <!-- VIEW 2: Verify OTP (Mobile or Email) -->
      <div data-auth-pane="otp" class="d-none">
        <button type="button" class="auth-link-btn p-0 mb-3" data-otp-back><i class="bi bi-arrow-left me-1"></i>Change <span data-otp-chan-label>number</span></button>
        <div class="small text-muted mb-2">Enter the 6-digit OTP sent to <strong class="text-dark" data-otp-target></strong></div>
        <div class="otp-demo-pill d-none mb-3" data-otp-demo></div>
        <form data-verify-otp-form novalidate>
          <div class="mb-3">
            <input name="otp" type="text" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" class="form-control text-center fw-bold fs-5" style="letter-spacing:0.32em;" placeholder="••••••" required autocomplete="one-time-code">
            <div class="invalid-feedback">Please enter the 6-digit OTP.</div>
          </div>
          <button type="submit" class="btn btn-ts w-100">Verify &amp; Continue</button>
        </form>
        <div class="d-flex justify-content-between align-items-center mt-3 small">
          <button type="button" class="auth-link-btn p-0" data-resend-otp>Resend OTP</button>
          <button type="button" class="auth-link-btn p-0" data-switch-view="password">Login with Password</button>
        </div>
      </div>

      <!-- VIEW 3: Email OTP -->
      <div data-auth-pane="email" class="d-none">
        <button type="button" class="auth-link-btn p-0 mb-3" data-switch-view="mobile"><i class="bi bi-arrow-left me-1"></i>Back to Mobile OTP</button>
        <form data-email-otp-form novalidate>
          <div class="mb-3">
            <label class="form-label">Email Address</label>
            <input name="email" type="email" class="form-control" placeholder="you@example.com" required autocomplete="email">
            <div class="invalid-feedback">Please enter a valid email address.</div>
          </div>
          <button type="submit" class="btn btn-ts w-100">Get Email OTP</button>
          <div class="mt-2 d-none" data-unreg-box="email"></div>
        </form>
        <div class="text-center mt-3">
          <button type="button" class="auth-link-btn" data-switch-view="password">Or login with password</button>
        </div>
      </div>

      <!-- VIEW 4: Continue with Google -->
      <div data-auth-pane="google" class="d-none">
        <button type="button" class="auth-link-btn p-0 mb-3" data-switch-view="mobile"><i class="bi bi-arrow-left me-1"></i>Back to all options</button>
        <div class="p-3 rounded-4 bg-light border small mb-3 d-flex align-items-center gap-2">
          ${GOOGLE_SVG}
          <span>Sign in with your Google email, or continue directly into registration with your email pre-filled.</span>
        </div>
        <form data-google-form novalidate>
          <div class="mb-3">
            <label class="form-label">Google Email *</label>
            <input name="email" type="email" class="form-control" placeholder="name@gmail.com" required autocomplete="email">
            <div class="invalid-feedback">Enter a valid Google email address.</div>
          </div>
          <div class="mb-3">
            <label class="form-label">Full Name (optional)</label>
            <input name="name" type="text" class="form-control" placeholder="Your full name">
          </div>
          <button type="submit" class="btn btn-ts w-100" data-google-submit-btn>${GOOGLE_SVG} <span class="ms-2">Continue with Google</span></button>
          <div class="mt-2 d-none" data-google-status></div>
        </form>
      </div>

      <!-- VIEW 5: Password Login (Member & Super Admin) -->
      <div data-auth-pane="password" class="d-none">
        <button type="button" class="auth-link-btn p-0 mb-2" data-switch-view="mobile"><i class="bi bi-arrow-left me-1"></i>Use Mobile OTP instead</button>
        <form data-pw-login-form novalidate>
          <div class="seg mb-3">
            <input type="radio" name="role" id="${uid}_rU" value="user" checked><label for="${uid}_rU"><i class="bi bi-person me-1"></i>Member</label>
            <!-- Temporarily hidden; remove d-none to unhide the Super Admin button -->
            <input type="radio" name="role" id="${uid}_rA" value="admin"><label for="${uid}_rA" class="d-none"><i class="bi bi-shield-lock me-1"></i>Super Admin</label>
          </div>
          <div class="alert alert-warning small py-2 d-none" data-role-note><i class="bi bi-shield-exclamation me-1"></i>Restricted Super Admin portal. Role verified securely.</div>
          <div class="mb-3"><label class="form-label">Email or username</label><input name="login" class="form-control" required autocomplete="username"><div class="invalid-feedback">Please enter your email or username.</div></div>
          <div class="mb-2"><label class="form-label">Password</label><div class="position-relative"><input name="password" type="password" class="form-control" required autocomplete="current-password"><button type="button" class="pw-toggle" aria-label="Show password"><i class="bi bi-eye"></i></button></div><div class="invalid-feedback">Password is required.</div></div>
          <div class="d-flex justify-content-between align-items-center mb-3 small">
            <div class="form-check"><input class="form-check-input" type="checkbox" id="${uid}_rem"><label class="form-check-label" for="${uid}_rem">Remember me</label></div>
            <a href="#" data-auth-forgot>Forgot password?</a>
          </div>
          <button type="submit" class="btn btn-ts w-100"><i class="bi bi-box-arrow-in-right me-2"></i>Login</button>
          <div class="mt-3 p-2 px-3 rounded-4 bg-light border small d-flex align-items-center justify-content-between gap-2">
            <span class="text-muted"><i class="bi bi-magic me-1"></i>Preview Desk:</span>
            <button type="button" class="btn btn-sm btn-outline-danger py-1 px-2" data-demo-login="admin">Fill Super Admin</button>
          </div>
        </form>
      </div>

      <!-- VIEW 6: Forgot Password (used inside modal) -->
      <div data-auth-pane="forgot" class="d-none">
        <button type="button" class="auth-link-btn p-0 mb-2" data-switch-view="password"><i class="bi bi-arrow-left me-1"></i>Back to password login</button>
        <form data-modal-forgot-form novalidate>
          <div class="mb-3"><label class="form-label">Registered Email *</label><input type="email" name="email" class="form-control" required><div class="invalid-feedback">Valid email required.</div></div>
          <div class="mb-3"><label class="form-label">New Password (optional instant reset)</label><input type="password" name="newPassword" class="form-control" minlength="8" placeholder="8+ characters"></div>
          <button type="submit" class="btn btn-ts w-100">Reset Password</button>
        </form>
      </div>

      <p class="text-center small text-muted mt-3 mb-0">New to Tujhi Saath? <a href="register.html" class="fw-semibold text-decoration-none">Create a free profile</a></p>
    `;

    bindPasswordToggleIn(mountEl);

    const panes = [...mountEl.querySelectorAll('[data-auth-pane]')];
    const titleEl = mountEl.querySelector('[data-auth-title]');
    const subEl = mountEl.querySelector('[data-auth-sub]');
    const googleForm = mountEl.querySelector('[data-google-form]');
    const googleBtn = googleForm.querySelector('[data-google-submit-btn]');
    const googleStatus = googleForm.querySelector('[data-google-status]');
    const defaultGoogleBtnHtml = googleBtn ? googleBtn.innerHTML : '';
    let lastOtpPayload = null;
    let challengeToken = '';

    function setView(viewName) {
      panes.forEach(p => p.classList.toggle('d-none', p.dataset.authPane !== viewName));
      if (viewName === 'mobile') {
        titleEl.textContent = 'Welcome back';
        subEl.textContent = 'Enter your details to continue';
      } else if (viewName === 'otp') {
        titleEl.textContent = 'Verify OTP';
        subEl.textContent = 'Enter the verification code to sign in';
      } else if (viewName === 'email') {
        titleEl.textContent = 'Continue with Email';
        subEl.textContent = 'Receive a one-time login code on your email';
      } else if (viewName === 'google') {
        titleEl.textContent = 'Continue with Google';
        subEl.textContent = 'Quick sign-in with your Google email';
        if (googleStatus) googleStatus.classList.add('d-none');
        if (googleBtn) {
          googleBtn.disabled = false;
          googleBtn.innerHTML = defaultGoogleBtnHtml;
        }
      } else if (viewName === 'password') {
        const isAdmin = mountEl.querySelector(`#${uid}_rA`)?.checked;
        titleEl.textContent = isAdmin ? 'Super Admin Login' : 'Member Login';
        subEl.textContent = 'Welcome back — access your profile & verified matches';
      } else if (viewName === 'forgot') {
        titleEl.textContent = 'Account Recovery';
        subEl.textContent = 'Reset your password using your registered email';
      }
    }

    mountEl.querySelectorAll('[data-switch-view]').forEach(btn => {
      btn.addEventListener('click', () => setView(btn.dataset.switchView));
    });

    // Mobile OTP input readiness & submission
    const mobForm = mountEl.querySelector('[data-mobile-otp-form]');
    const mobInput = mobForm.querySelector('input[name="mobile"]');
    const ccSelect = mobForm.querySelector('select[name="countryCode"]');
    const otpBtn = mobForm.querySelector('[data-otp-btn]');
    const mobUnreg = mobForm.querySelector('[data-unreg-box="mobile"]');

    const updateOtpReady = () => {
      const digits = mobInput.value.replace(/\D/g, '');
      const need = ccSelect.value === '+91' ? 10 : 7;
      otpBtn.classList.toggle('is-ready', digits.length >= need);
    };
    mobInput.addEventListener('input', () => {
      mobUnreg.classList.add('d-none');
      updateOtpReady();
    });
    ccSelect.addEventListener('change', updateOtpReady);

    async function dispatchOtpRequest(payload, unregBox) {
      unregBox.classList.add('d-none');
      const res = await window.TS_API.requestOtp(payload);
      lastOtpPayload = payload;
      challengeToken = res.challengeToken;
      mountEl.querySelector('[data-otp-target]').textContent = res.maskedTarget;
      mountEl.querySelector('[data-otp-chan-label]').textContent = payload.channel === 'email' ? 'email' : 'number';
      const demoEl = mountEl.querySelector('[data-otp-demo]');
      if (res.demoMode && res.demoOtp) {
        demoEl.classList.remove('d-none');
        demoEl.innerHTML =
          `<div class="d-flex justify-content-between align-items-center gap-2">` +
          `<span><i class="bi bi-shield-check text-warning me-1"></i>Preview OTP: <strong>${esc(res.demoOtp)}</strong></span>` +
          `<button type="button" class="btn btn-link btn-sm p-0 fw-semibold text-decoration-none" data-fill-otp="${esc(res.demoOtp)}">Auto-fill</button>` +
          `</div>`;
        demoEl.querySelector('[data-fill-otp]')?.addEventListener('click', e => {
          mountEl.querySelector('[data-verify-otp-form] input[name="otp"]').value = e.currentTarget.dataset.fillOtp;
        });
      } else {
        demoEl.classList.add('d-none');
      }
      setView('otp');
      mountEl.querySelector('[data-verify-otp-form] input[name="otp"]').focus();
    }

    mobForm.addEventListener('submit', async e => {
      e.preventDefault();
      const digits = mobInput.value.replace(/\D/g, '');
      if (digits.length < 7) {
        showToast('Please enter a valid mobile number.', true);
        mobInput.focus();
        return;
      }
      otpBtn.disabled = true;
      try {
        await dispatchOtpRequest({ channel: 'mobile', countryCode: ccSelect.value, mobile: digits }, mobUnreg);
        showToast('OTP generated! Enter the 6-digit code to continue.');
      } catch (err) {
        if (err.notRegistered) {
          const qs = new URLSearchParams({ mobile: digits, cc: ccSelect.value, via: 'mobile_otp' }).toString();
          mobUnreg.innerHTML =
            `<div class="alert alert-warning small py-2 mb-0">` +
            `<div>${esc(err.message)}</div>` +
            `<a href="register.html?${qs}" class="btn btn-sm btn-ts mt-2 w-100">Create Profile with This Number</a>` +
            `</div>`;
          mobUnreg.classList.remove('d-none');
        } else {
          showToast(err.message || 'Could not send OTP.', true);
        }
      } finally {
        otpBtn.disabled = false;
      }
    });

    // Email OTP form
    const emailOtpForm = mountEl.querySelector('[data-email-otp-form]');
    const emailUnreg = emailOtpForm.querySelector('[data-unreg-box="email"]');
    emailOtpForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (!emailOtpForm.checkValidity()) { emailOtpForm.classList.add('was-validated'); return; }
      const email = emailOtpForm.querySelector('input[name="email"]').value.trim();
      try {
        await dispatchOtpRequest({ channel: 'email', email }, emailUnreg);
        showToast('Email OTP generated! Check the code below to continue.');
      } catch (err) {
        if (err.notRegistered) {
          const qs = new URLSearchParams({ email, via: 'email_otp' }).toString();
          emailUnreg.innerHTML =
            `<div class="alert alert-warning small py-2 mb-0">` +
            `<div>${esc(err.message)}</div>` +
            `<a href="register.html?${qs}" class="btn btn-sm btn-ts mt-2 w-100">Register Free with This Email</a>` +
            `</div>`;
          emailUnreg.classList.remove('d-none');
        } else {
          showToast(err.message || 'Could not send Email OTP.', true);
        }
      }
    });

    // Verify OTP form
    const verifyForm = mountEl.querySelector('[data-verify-otp-form]');
    verifyForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (!verifyForm.checkValidity()) { verifyForm.classList.add('was-validated'); return; }
      const otp = verifyForm.querySelector('input[name="otp"]').value.trim();
      try {
        const res = await window.TS_API.verifyOtp({ challengeToken, otp });
        showToast('Signed in successfully! Redirecting...');
        setTimeout(() => {
          window.location.href = res.user.role === 'super_admin' ? 'admin.html' : 'dashboard.html';
        }, 450);
      } catch (err) {
        showToast(err.message || 'OTP verification failed.', true);
      }
    });

    mountEl.querySelector('[data-otp-back]')?.addEventListener('click', () => {
      setView(lastOtpPayload && lastOtpPayload.channel === 'email' ? 'email' : 'mobile');
    });

    mountEl.querySelector('[data-resend-otp]')?.addEventListener('click', async () => {
      if (!lastOtpPayload) return;
      try {
        await dispatchOtpRequest(lastOtpPayload, lastOtpPayload.channel === 'email' ? emailUnreg : mobUnreg);
        showToast('A fresh OTP has been issued.');
      } catch (err) {
        showToast(err.message || 'Could not resend OTP.', true);
      }
    });

    // Google Continue form
    googleForm.addEventListener('submit', async e => {
      e.preventDefault();
      googleStatus?.classList.add('d-none');
      if (!googleForm.checkValidity()) {
        googleForm.classList.add('was-validated');
        return;
      }
      const fd = new FormData(googleForm);
      const email = String(fd.get('email') || '').trim();
      const name = String(fd.get('name') || '').trim();
      if (googleBtn) {
        googleBtn.disabled = true;
        googleBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Connecting Google account...';
      }
      try {
        const res = await window.TS_API.googleAuth({ email, name });
        if (res.registered && res.user) {
          if (googleStatus) {
            googleStatus.innerHTML = `<div class="alert alert-success small py-2 mb-0"><i class="bi bi-check-circle-fill me-1"></i>Signed in as <strong>${esc(email)}</strong>. Opening your dashboard...</div>`;
            googleStatus.classList.remove('d-none');
          }
          showToast('Signed in with Google! Redirecting...');
          setTimeout(() => { window.location.href = 'dashboard.html'; }, 350);
        } else {
          if (googleStatus) {
            googleStatus.innerHTML = `<div class="alert alert-info small py-2 mb-0"><i class="bi bi-person-plus-fill me-1"></i>Google email verified (<strong>${esc(email)}</strong>). Opening quick profile setup...</div>`;
            googleStatus.classList.remove('d-none');
          }
          showToast('Google email verified! Complete your profile setup.');
          const qs = new URLSearchParams({ email, name, via: 'google' }).toString();
          setTimeout(() => { window.location.href = 'register.html?' + qs; }, 400);
        }
      } catch (err) {
        if (googleStatus) {
          googleStatus.innerHTML = `<div class="alert alert-danger small py-2 mb-0"><i class="bi bi-exclamation-triangle-fill me-1"></i>${esc(err.message || 'Google sign-in failed.')}</div>`;
          googleStatus.classList.remove('d-none');
        }
        showToast(err.message || 'Google sign-in failed.', true);
        if (googleBtn) {
          googleBtn.disabled = false;
          googleBtn.innerHTML = defaultGoogleBtnHtml;
        }
      }
    });

    // Password login form (Member & Super Admin)
    const pwForm = mountEl.querySelector('[data-pw-login-form]');
    const roleNote = pwForm.querySelector('[data-role-note]');
    pwForm.querySelectorAll('input[name="role"]').forEach(r => r.addEventListener('change', () => {
      const admin = r.value === 'admin' && r.checked;
      titleEl.textContent = admin ? 'Super Admin Login' : 'Member Login';
      roleNote.classList.toggle('d-none', !admin);
    }));

    pwForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (!pwForm.checkValidity()) { pwForm.classList.add('was-validated'); return; }
      const fd = new FormData(pwForm);
      try {
        const res = await window.TS_API.login({
          login: fd.get('login'),
          password: fd.get('password'),
          role: fd.get('role'),
          remember: !!pwForm.querySelector(`#${uid}_rem`)?.checked
        });
        showToast('Signed in successfully! Redirecting...');
        setTimeout(() => {
          window.location.href = res.user.role === 'super_admin' ? 'admin.html' : 'dashboard.html';
        }, 450);
      } catch (err) {
        showToast(err.message || 'Invalid credentials.', true);
      }
    });

    pwForm.querySelectorAll('[data-demo-login="admin"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const admRadio = pwForm.querySelector(`#${uid}_rA`);
        if (admRadio) {
          admRadio.checked = true;
          admRadio.dispatchEvent(new Event('change'));
        }
        pwForm.querySelector('input[name="login"]').value = 'admin@tujhisaath.com';
        pwForm.querySelector('input[name="password"]').value = 'Admin@Tujhi2026';
      });
    });

    mountEl.querySelector('[data-auth-forgot]')?.addEventListener('click', e => {
      e.preventDefault();
      if (onForgot) onForgot();
      else setView('forgot');
    });

    // Modal Forgot Password handler
    const modalForgotForm = mountEl.querySelector('[data-modal-forgot-form]');
    modalForgotForm?.addEventListener('submit', async e => {
      e.preventDefault();
      if (!modalForgotForm.checkValidity()) { modalForgotForm.classList.add('was-validated'); return; }
      const fd = new FormData(modalForgotForm);
      try {
        const res = await window.TS_API.forgotPassword({
          email: fd.get('email'),
          newPassword: fd.get('newPassword') || ''
        });
        showToast(res.message || 'Reset request sent.');
        modalForgotForm.reset();
        setView('password');
      } catch (err) {
        showToast(err.message || 'Unable to process reset.', true);
      }
    });

    // Honor initial view / role
    if (opts.initialRole === 'admin') {
      const admRadio = pwForm.querySelector(`#${uid}_rA`);
      if (admRadio) {
        admRadio.checked = true;
        admRadio.dispatchEvent(new Event('change'));
      }
      setView('password');
    } else if (opts.initialView) {
      setView(opts.initialView);
    } else {
      setView('mobile');
    }

    return { setView };
  }

  function initLogin() {
    const inner = document.querySelector('.auth-inner');
    const mount = document.getElementById('loginWidgetMount');
    if (mount) {
      const qs = new URLSearchParams(window.location.search);
      const initialRole = qs.get('role') === 'admin' ? 'admin' : 'user';
      const initialView = qs.get('mode') === 'password' || initialRole === 'admin' ? 'password' : 'mobile';
      mountWelcomeAuth(mount, {
        uidPrefix: 'page',
        isModal: false,
        initialRole,
        initialView,
        onForgot: inner ? () => inner.classList.add('show-back') : null
      });
    }

    if (inner) {
      document.querySelectorAll('[data-flip]').forEach(b => b.addEventListener('click', e => {
        e.preventDefault();
        inner.classList.toggle('show-back');
      }));
    }

    const forgotForm = document.getElementById('forgotForm');
    if (forgotForm && inner) {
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

  function initLoginModalTriggers() {
    const pageFile = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (pageFile === 'login.html') return;

    function ensureLoginModal() {
      let modalEl = document.getElementById('tsLoginModal');
      if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.className = 'modal fade ts-login-modal';
        modalEl.id = 'tsLoginModal';
        modalEl.tabIndex = -1;
        modalEl.setAttribute('aria-hidden', 'true');
        modalEl.innerHTML =
          '<div class="modal-dialog modal-dialog-centered modal-dialog-scrollable" style="max-width:440px">' +
          '  <div class="modal-content">' +
          '    <div class="welcome-auth-card" id="tsLoginModalMount"></div>' +
          '  </div>' +
          '</div>';
        document.body.appendChild(modalEl);
        mountWelcomeAuth(modalEl.querySelector('#tsLoginModalMount'), {
          uidPrefix: 'modal',
          isModal: true
        });
      }
      return modalEl;
    }

    document.addEventListener('click', e => {
      const link = e.target.closest('a[href="login.html"], [data-open-login]');
      if (!link) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      // Only intercept modal triggers from navbar, preview modals, or match CTAs (not footer/new-tab links unless desired; let's intercept navbar, preview modal, matches CTA, and register "Login here")
      const inEligibleZone = link.matches('[data-open-login]') ||
        Boolean(link.closest('#navAuthCta, #profilePreviewModal, #matchSummaryActions, #regForm, #regDone'));
      if (!inEligibleZone) return;
      e.preventDefault();
      // Close any open modal first (e.g. profilePreviewModal)
      const openModal = link.closest('.modal.show');
      if (openModal && window.bootstrap) {
        bootstrap.Modal.getOrCreateInstance(openModal).hide();
      }
      const modalEl = ensureLoginModal();
      if (window.bootstrap) bootstrap.Modal.getOrCreateInstance(modalEl).show();
    });
  }

  /* ---------- Private Match Pool Summary Page (matches.html) ---------- */
  async function initMatchesDirectory() {
    const summaryBox = document.getElementById('matchSummaryBox');
    const form = document.getElementById('matchesFilterForm');
    if (!summaryBox || !form || !window.TS_API) return;

    const countLabel = document.getElementById('matchesCountLabel');
    const highlightsBox = document.getElementById('matchSummaryHighlights');
    const actionsBox = document.getElementById('matchSummaryActions');
    const genderInput = document.getElementById('dirGenderInput');
    const genderPills = document.querySelectorAll('[data-dir-gender]');

    // Read URL params if navigated from Home Quick Search
    const qs = new URLSearchParams(window.location.search);
    if (qs.get('gender') && ['all', 'bride', 'groom'].includes(qs.get('gender'))) {
      genderInput.value = qs.get('gender');
      genderPills.forEach(b => b.classList.toggle('active', b.dataset.dirGender === genderInput.value));
    }
    if (qs.get('city')) {
      const citySel = form.querySelector('[name="city"]');
      const cityVal = qs.get('city');
      if (citySel && ![...citySel.options].some(o => o.value.toLowerCase() === cityVal.toLowerCase())) {
        citySel.add(new Option(cityVal, cityVal, true, true));
      } else if (citySel) {
        const matched = [...citySel.options].find(o => o.value.toLowerCase() === cityVal.toLowerCase());
        if (matched) citySel.value = matched.value;
      }
    }
    if (qs.get('minAge') && qs.get('maxAge')) {
      const ageSel = form.querySelector('[name="ageRange"]');
      const rangeVal = `${qs.get('minAge')}-${qs.get('maxAge')}`;
      if (ageSel && ![...ageSel.options].some(o => o.value === rangeVal)) {
        ageSel.add(new Option(`${qs.get('minAge')} – ${qs.get('maxAge')} yrs`, rangeVal, true, true));
      } else if (ageSel) {
        ageSel.value = rangeVal;
      }
    }
    if (qs.get('religion')) form.querySelector('[name="religion"]').value = qs.get('religion');

    // If user is already signed in, update summary CTA and lock directory to opposite gender
    let enforcedGender = '';
    try {
      const me = await window.TS_API.getMe();
      if (me && me.user) {
        enforcedGender = getTargetMatchGender(me.user);
        if (enforcedGender) {
          genderInput.value = enforcedGender;
          genderPills.forEach(b => {
            const match = b.dataset.dirGender === enforcedGender;
            b.classList.toggle('active', match);
            b.classList.toggle('d-none', !match);
          });
        }
        if (actionsBox) {
          const dest = me.user.role === 'super_admin' ? 'admin.html' : 'dashboard.html';
          const label = me.user.role === 'super_admin' ? 'Open Admin Console' : 'Open Private Match Search';
          actionsBox.innerHTML = `<a href="${dest}" class="btn btn-gold"><i class="bi bi-speedometer2 me-1"></i>${label}</a><a href="inquiry.html?plan=Assisted" class="btn btn-outline-light"><i class="bi bi-whatsapp me-1"></i>Request Assisted Shortlist</a>`;
        }
      }
    } catch (e) {}

    async function updateSummary() {
      const fd = new FormData(form);
      const ageParts = String(fd.get('ageRange') || '18-65').split('-');
      const filters = {
        gender: enforcedGender || genderInput.value || 'all',
        minAge: ageParts[0] || 18,
        maxAge: ageParts[1] || 65,
        city: fd.get('city') || '',
        religion: fd.get('religion') || 'Any',
        q: String(fd.get('q') || '').trim()
      };
      try {
        const res = await window.TS_API.getFeaturedProfiles(filters);
        const list = res.profiles || [];
        if (countLabel) countLabel.textContent = String(list.length);
        if (highlightsBox) {
          if (!list.length) {
            highlightsBox.innerHTML = '<span class="badge bg-white bg-opacity-10 text-white border border-light border-opacity-25 px-3 py-2 text-wrap text-start lh-sm mw-100">No exact match in current filter — try broadening City or Age Range</span>';
          } else {
            highlightsBox.innerHTML = list.slice(0, 4).map(p =>
              `<span class="badge bg-white bg-opacity-10 text-white border border-light border-opacity-25 rounded-pill px-3 py-2 fw-normal text-wrap text-start lh-sm mw-100">${esc(p.roleTag)} · ${esc(p.age)} yrs · ${esc(p.city)} · ${esc(p.education)}</span>`
            ).join('');
          }
        }
      } catch (e) {}
    }

    function resetAll() {
      form.reset();
      const target = enforcedGender || 'all';
      genderInput.value = target;
      genderPills.forEach(b => b.classList.toggle('active', b.dataset.dirGender === target));
      updateSummary();
    }

    genderPills.forEach(btn => {
      btn.addEventListener('click', () => {
        if (enforcedGender && btn.dataset.dirGender !== enforcedGender) return;
        genderInput.value = btn.dataset.dirGender || 'all';
        genderPills.forEach(b => b.classList.toggle('active', b === btn));
        updateSummary();
      });
    });

    form.addEventListener('submit', e => { e.preventDefault(); updateSummary(); });
    form.querySelectorAll('select').forEach(s => s.addEventListener('change', updateSummary));
    document.getElementById('dirResetFilters')?.addEventListener('click', resetAll);

    updateSummary();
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
})();
