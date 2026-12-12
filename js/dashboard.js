/* =========================================================
   Tujhi Saath — Private Member Dashboard Logic
   ========================================================= */
(function () {
  'use strict';

  const esc = s => window.TS_API.escapeHtml(s);
  let currentUser = null;
  let currentMembership = null;
  let pendingPhotoData = '';
  let galleryPhotos = [];

  function getTargetMatchGender(user) {
    if (!user || user.role !== 'user') return '';
    const pf = String((user.profile && user.profile.profile_for) || '').trim().toLowerCase();
    if (pf === 'groom' || pf === 'male') return 'bride';
    if (pf === 'bride' || pf === 'female') return 'groom';
    return '';
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await refreshDashboard();
    initTabs();
    initEditForm();
    initPasswordForm();
    initLogout();
    if (window.TS_API && window.TS_API.STORAGE_KEY) {
      window.addEventListener('storage', e => {
        if (e.key === window.TS_API.STORAGE_KEY) refreshDashboard();
      });
    }
  });

  async function refreshDashboard() {
    try {
      const meRes = await window.TS_API.getMe();
      currentUser = meRes.user;
      currentMembership = meRes.membership || {
        plan: currentUser.membershipPlan || 'Basic',
        interestLimit: (currentUser.membershipPlan || 'Basic') === 'Basic' ? 5 : null,
        interestsUsed: (meRes.interests?.sent || []).length,
        canUnlockContacts: ['Premium', 'Assisted'].includes(currentUser.membershipPlan),
        canMessage: ['Premium', 'Assisted'].includes(currentUser.membershipPlan),
        hasRelationshipManager: currentUser.membershipPlan === 'Assisted'
      };
      if (currentUser.role === 'super_admin') {
        window.location.href = 'admin.html';
        return;
      }
      document.getElementById('dashApp').style.display = 'block';
      document.getElementById('dashGate').style.display = 'none';
      renderHeader(meRes);
      renderInterests(meRes.interests || { sent: [], received: [] });
      hydrateProfileForm(currentUser);
      await loadMessages();
      const targetGender = getTargetMatchGender(currentUser);
      const genderSel = document.querySelector('#dashMatchFilter select[name="gender"]');
      if (genderSel && targetGender) {
        genderSel.innerHTML = targetGender === 'bride'
          ? '<option value="bride" selected>Female Profiles (Brides)</option>'
          : '<option value="groom" selected>Male Profiles (Grooms)</option>';
      }
      await loadMatches(targetGender ? { gender: targetGender } : {});
    } catch (err) {
      document.getElementById('dashGate').style.display = 'block';
      document.getElementById('dashApp').style.display = 'none';
    }
  }

  function renderHeader(meRes) {
    const u = meRes.user;
    const p = u.profile || {};
    document.getElementById('navMemberName').textContent = p.full_name || u.username;
    document.getElementById('meName').textContent = p.full_name || u.username;
    document.getElementById('mePhoto').src = p.profile_photo || 'assets/images/real/bride-2.jpg';
    document.getElementById('meMeta').textContent = `${p.profile_for === 'groom' ? 'Groom' : 'Bride'} · ${p.city || ''}, ${p.state || ''} · @${u.username}`;

    const sb = document.getElementById('meStatusBadge');
    sb.textContent = u.status.toUpperCase();
    sb.className = `status-pill status-${u.status}`;

    document.getElementById('mePlanBadge').textContent = `${u.membershipPlan || 'Basic'} Plan`;
    const pct = p.completionPct || 0;
    document.getElementById('mePctBar').style.width = pct + '%';
    document.getElementById('mePctText').textContent = pct + '%';

    document.getElementById('secPlan').textContent = u.membershipPlan || 'Basic';
    document.getElementById('secVerif').textContent = u.verificationStatus || 'pending';
    document.getElementById('secIdDoc').textContent = (p.id_type ? p.id_type + ' — ' : '') + (p.id_document_name || 'Submitted');
    const lastLoginEl = document.getElementById('secLastLogin');
    if (lastLoginEl) {
      lastLoginEl.textContent = u.lastLoginAt
        ? `${new Date(u.lastLoginAt).toLocaleString()} (${u.lastLoginMethod || 'Login'} · ${u.loginCount || 1} total)`
        : 'Current session';
    }

    const mem = currentMembership || {};
    const planName = u.membershipPlan || 'Basic';
    const valEl = document.getElementById('secPlanValidity');
    if (valEl) {
      valEl.textContent = mem.expiresAt ? ('Valid until ' + new Date(mem.expiresAt).toLocaleDateString()) : (planName === 'Basic' ? 'Unlimited' : 'Active');
    }

    const featBox = document.getElementById('secPlanFeatures');
    if (featBox) {
      const yes = '<i class="bi bi-check-circle-fill text-success me-1"></i>';
      const lock = '<i class="bi bi-lock-fill text-muted me-1"></i>';
      featBox.innerHTML =
        `<div class="mb-1">${yes}Profile &amp; up to 5 gallery photos (${(p.photos || []).length}/5 uploaded)</div>` +
        `<div class="mb-1">${u.verificationStatus === 'verified' ? yes : '<i class="bi bi-hourglass-split text-warning me-1"></i>'}ID Verification Badge (${esc(u.verificationStatus || 'pending')})</div>` +
        `<div class="mb-1">${mem.canUnlockContacts ? yes : lock}Unlock verified mobile &amp; email details</div>` +
        `<div class="mb-1">${mem.canMessage ? yes : lock}Unlimited Express Interest &amp; Direct Messaging</div>` +
        `<div class="mb-1">${mem.isSpotlight ? yes : lock}Priority spotlight placement in matches</div>` +
        `<div>${mem.hasRelationshipManager ? yes : lock}Dedicated Relationship Manager &amp; family calls</div>`;
    }

    const reqBox = document.getElementById('secUpgradeStatus');
    if (reqBox) {
      const lr = mem.latestRequest;
      if (lr && lr.status === 'pending') {
        reqBox.innerHTML = `<div class="alert alert-warning small py-2 mb-0"><i class="bi bi-hourglass-split me-1"></i>Your <strong>${esc(lr.plan)}</strong> upgrade request (${esc(lr.preferredContact)}) is awaiting Super Admin review.</div>`;
      } else if (lr && lr.status === 'approved') {
        reqBox.innerHTML = `<div class="alert alert-success small py-2 mb-0"><i class="bi bi-patch-check-fill me-1"></i>Your <strong>${esc(lr.plan)}</strong> plan is active!</div>`;
      } else {
        reqBox.innerHTML = '';
      }
    }

    const rmBox = document.getElementById('secRmBox');
    if (rmBox) {
      if (mem.hasRelationshipManager) {
        rmBox.classList.remove('d-none');
        rmBox.innerHTML =
          `<div class="p-3 rounded-3 border bg-white">` +
          `<strong class="d-block text-danger small mb-1"><i class="bi bi-person-heart me-1"></i>Dedicated Relationship Manager</strong>` +
          `<div class="small text-muted mb-2">${esc(mem.relationshipManager || 'Andheri West, Mumbai Desk')}</div>` +
          `<a data-wa class="btn btn-sm btn-outline-success"><i class="bi bi-whatsapp me-1"></i>Coordinate Family Call</a>` +
          `</div>`;
      } else {
        rmBox.classList.add('d-none');
      }
    }

    const upBtns = document.getElementById('secUpgradeBtns');
    if (upBtns) {
      upBtns.classList.toggle('d-none', planName === 'Assisted');
    }

    const pend = document.getElementById('pendingBannerWrap');
    if (u.status === 'deactivated') {
      pend.innerHTML = '<div class="alert alert-danger small mb-0 py-2 px-3"><i class="bi bi-slash-circle me-1"></i>Account deactivated. Please contact Tujhi Saath support.</div>';
    } else if (u.verificationStatus === 'rejected') {
      pend.innerHTML = '<div class="alert alert-danger small mb-0 py-2 px-3"><i class="bi bi-exclamation-triangle me-1"></i>ID verification requires attention. Please contact support.</div>';
    } else if (u.status === 'pending') {
      pend.innerHTML = '<div class="alert alert-warning small mb-0 py-2 px-3"><i class="bi bi-hourglass-split me-1"></i>Awaiting Super Admin ID verification before going live.</div>';
    } else {
      pend.innerHTML = '<div class="alert alert-success small mb-0 py-2 px-3"><i class="bi bi-patch-check-fill me-1"></i>Active &amp; Verified Profile</div>';
    }
  }

  function initTabs() {
    document.querySelectorAll('#dashNav .nav-link').forEach(link => {
      link.addEventListener('click', () => {
        document.querySelectorAll('#dashNav .nav-link').forEach(l => l.classList.remove('active'));
        link.classList.add('active');
        const tab = link.dataset.tab;
        document.querySelectorAll('.dash-pane').forEach(p => p.classList.toggle('d-none', p.id !== 'tab-' + tab));
      });
    });
  }

  async function loadMatches(filters = {}) {
    const grid = document.getElementById('dashMatchesGrid');
    const targetGender = getTargetMatchGender(currentUser);
    const activeFilters = { ...filters };
    if (targetGender) activeFilters.gender = targetGender;
    try {
      const res = await window.TS_API.getMatches(activeFilters);
      const list = res.matches || [];
      if (!list.length) {
        grid.innerHTML = '<div class="col-12"><div class="form-card text-center py-4 text-muted">No verified matches matched your current filter.</div></div>';
        return;
      }
      grid.innerHTML = list.map(m => {
        const fallbackImg = m.profile_for === 'groom' ? 'assets/images/real/groom-4.jpg' : 'assets/images/real/bride-2.jpg';
        return `
        <div class="col-md-6 col-xl-4">
          <article class="match-card">
            <div class="mc-photo">
              <img src="${esc(m.profile_photo || fallbackImg)}" alt="${esc(m.full_name)}">
              ${m.verified ? '<span class="badge-verified"><i class="bi bi-check-circle-fill"></i> Verified</span>' : ''}
              ${m.isSpotlight ? '<span class="badge bg-warning text-dark position-absolute bottom-0 end-0 m-2 rounded-pill shadow-sm" style="font-size:0.7rem;"><i class="bi bi-stars me-1"></i>Spotlight</span>' : ''}
              <span class="badge-role-tag">${esc(m.roleTag)} · ${esc(m.religion)}</span>
            </div>
            <div class="mc-body">
              <div class="mc-head"><h5 class="mc-name">${esc(m.full_name)}</h5><span class="mc-age">${esc(m.age)}</span></div>
              <div class="mc-meta">
                <div><i class="bi bi-geo-alt text-danger"></i><span>${esc(m.city)}, ${esc(m.state)}</span></div>
                <div><i class="bi bi-mortarboard text-danger"></i><span>${esc(m.education)}</span></div>
                <div><i class="bi bi-briefcase text-danger"></i><span>${esc(m.occupation)}</span></div>
              </div>
              <div class="mc-actions">
                <button type="button" class="btn-mc-view" data-dm-view="${esc(m.id)}"><i class="bi bi-eye me-1"></i>Details</button>
                <button type="button" class="btn-mc-interest" data-dm-int="${esc(m.id)}"><i class="bi bi-heart me-1"></i>Interest</button>
              </div>
            </div>
          </article>
        </div>`;
      }).join('');

      grid.querySelectorAll('[data-dm-view]').forEach(b => b.addEventListener('click', () => {
        const m = list.find(x => x.id === b.dataset.dmView);
        if (!m) return;
        const fallbackImg = m.profile_for === 'groom' ? 'assets/images/real/groom-4.jpg' : 'assets/images/real/bride-2.jpg';
        const mainPhoto = m.profile_photo || fallbackImg;
        document.getElementById('dmPhoto').src = mainPhoto;
        const dmGal = document.getElementById('dmGallery');
        const allPhotos = [mainPhoto, ...(Array.isArray(m.photos) ? m.photos : [])].filter(Boolean);
        if (dmGal) {
          if (allPhotos.length > 1) {
            dmGal.classList.remove('d-none');
            dmGal.innerHTML = allPhotos.map((src, i) =>
              `<img src="${esc(src)}" alt="Photo ${i + 1}" style="cursor:pointer;border:2px solid ${i === 0 ? 'var(--ts-maroon)' : 'transparent'}" data-dm-thumb>`
            ).join('');
            dmGal.querySelectorAll('[data-dm-thumb]').forEach(img => img.addEventListener('click', () => {
              document.getElementById('dmPhoto').src = img.src;
              dmGal.querySelectorAll('[data-dm-thumb]').forEach(t => { t.style.borderColor = t === img ? 'var(--ts-maroon)' : 'transparent'; });
            }));
          } else {
            dmGal.classList.add('d-none');
            dmGal.innerHTML = '';
          }
        }
        document.getElementById('dmName').textContent = `${m.full_name} (${m.age} yrs)`;
        document.getElementById('dmSub').textContent = `${m.roleTag} · ${m.height} · ${m.marital_status} · ${m.religion}${m.community ? ' · ' + m.community : ''}`;
        document.getElementById('dmAbout').textContent = m.about || '';
        document.getElementById('dmDetails').innerHTML =
          `<div><strong>Location:</strong> ${esc(m.city)}, ${esc(m.state)}</div>` +
          `<div><strong>Education:</strong> ${esc(m.education)}</div>` +
          `<div><strong>Occupation:</strong> ${esc(m.occupation)}${m.company ? ' at ' + esc(m.company) : ''}</div>` +
          `<div><strong>Family:</strong> ${esc(m.family_type || 'Traditional')} · Mother tongue: ${esc(m.mother_tongue || 'Marathi')}</div>`;

        const cBox = document.getElementById('dmContactBox');
        if (m.contactUnlocked) {
          cBox.innerHTML =
            `<div class="alert alert-success small mb-3">` +
            `<strong>Verified Contact (${esc(currentUser.membershipPlan)} Plan):</strong><br>` +
            `Mobile: <a href="tel:${esc(m.mobile)}" class="fw-semibold">${esc(m.mobile)}</a> · ` +
            `Email: <a href="mailto:${esc(m.email)}" class="fw-semibold">${esc(m.email)}</a>` +
            `</div>` +
            `<form id="dmQuickMsgForm" class="d-flex gap-2">` +
            `  <input name="text" class="form-control form-control-sm" placeholder="Send a respectful message to ${esc(m.firstName)}..." required maxlength="1000">` +
            `  <button type="submit" class="btn btn-ts btn-sm text-nowrap"><i class="bi bi-send me-1"></i>Send</button>` +
            `</form>`;
          cBox.querySelector('#dmQuickMsgForm').addEventListener('submit', async ev => {
            ev.preventDefault();
            const txtInp = ev.target.querySelector('input[name="text"]');
            const txt = txtInp.value.trim();
            if (!txt) return;
            try {
              await window.TS_API.sendMessage(m.id, txt);
              txtInp.value = '';
              window.tsShowToast(`Message sent to ${m.firstName}!`);
              await loadMessages();
            } catch (err) {
              window.tsShowToast(err.message || 'Could not send message.', true);
            }
          });
        } else {
          cBox.innerHTML =
            `<div class="alert alert-warning small mb-0">` +
            `<div>Verified contact details &amp; direct messaging are unlocked on <strong>Premium</strong> &amp; <strong>Assisted</strong> plans.</div>` +
            `<button type="button" class="btn btn-ts btn-sm mt-2" data-plan-action="Premium"><i class="bi bi-stars me-1"></i>Upgrade to Unlock Contact &amp; Messaging</button>` +
            `</div>`;
        }
        bootstrap.Modal.getOrCreateInstance('#dashMatchModal').show();
      }));

      grid.querySelectorAll('[data-dm-int]').forEach(b => b.addEventListener('click', async () => {
        try {
          const r = await window.TS_API.expressInterest(b.dataset.dmInt);
          window.tsShowToast(r.alreadySent ? 'Already expressed interest.' : 'Interest sent to family!');
          const me = await window.TS_API.getMe();
          currentMembership = me.membership || currentMembership;
          renderHeader(me);
          renderInterests(me.interests);
        } catch (err) {
          window.tsShowToast(err.message, true);
          if (err.upgradeRequired && window.tsOpenPlanModal) {
            window.tsOpenPlanModal('Premium');
          }
        }
      }));
    } catch (e) {}

    const filterForm = document.getElementById('dashMatchFilter');
    if (filterForm && !filterForm.dataset.bound) {
      filterForm.dataset.bound = '1';
      filterForm.addEventListener('submit', e => {
        e.preventDefault();
        loadMatches(Object.fromEntries(new FormData(filterForm).entries()));
      });
    }
  }

  function renderGalleryPreview() {
    const wrap = document.getElementById('dashGalleryWrap');
    const box = document.getElementById('dashGalleryPreview');
    if (!wrap || !box) return;
    if (!galleryPhotos.length) {
      wrap.style.display = 'none';
      box.innerHTML = '';
      return;
    }
    wrap.style.display = 'block';
    box.innerHTML = galleryPhotos.map((src, idx) => `
      <div class="position-relative d-inline-block">
        <img src="${esc(src)}" alt="Gallery ${idx + 1}">
        <button type="button" class="btn btn-sm btn-danger position-absolute top-0 end-0 rounded-circle p-0" style="width:20px;height:20px;line-height:1;" data-remove-gal="${idx}" aria-label="Remove photo">&times;</button>
      </div>`).join('');
    box.querySelectorAll('[data-remove-gal]').forEach(btn => btn.addEventListener('click', () => {
      galleryPhotos.splice(Number(btn.dataset.removeGal), 1);
      renderGalleryPreview();
    }));
  }

  function hydrateProfileForm(u) {
    const f = document.getElementById('editProfileForm');
    const p = u.profile || {};
    f.querySelector('[name="mobile"]').value = u.mobile || '';
    for (const el of f.querySelectorAll('input[name],select[name],textarea[name]')) {
      if (el.name === 'mobile') continue;
      if (p[el.name] !== undefined) el.value = p[el.name];
    }
    galleryPhotos = Array.isArray(p.photos) ? p.photos.slice(0, 5) : [];
    renderGalleryPreview();
  }

  function initEditForm() {
    const inp = document.getElementById('dashPhotoInput');
    if (inp) {
      inp.addEventListener('change', async () => {
        if (inp.files[0]) pendingPhotoData = await window.tsFileToDataUrl(inp.files[0], true);
      });
    }
    const galInp = document.getElementById('dashGalleryInput');
    if (galInp) {
      galInp.addEventListener('change', async () => {
        for (const f of [...galInp.files]) {
          if (galleryPhotos.length >= 5) {
            window.tsShowToast('Maximum of 5 gallery photos reached.', true);
            break;
          }
          const url = await window.tsFileToDataUrl(f, true);
          if (url) galleryPhotos.push(url);
        }
        galInp.value = '';
        renderGalleryPreview();
      });
    }
    const form = document.getElementById('editProfileForm');
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(form).entries());
      if (pendingPhotoData) payload.profile_photo_data = pendingPhotoData;
      payload.photos_data = galleryPhotos.slice(0, 5);
      try {
        const res = await window.TS_API.updateMyProfile(payload);
        currentUser = res.user;
        pendingPhotoData = '';
        galleryPhotos = Array.isArray(res.user.profile?.photos) ? res.user.profile.photos.slice(0, 5) : [];
        renderGalleryPreview();
        renderHeader({ user: res.user });
        window.tsShowToast('Profile & gallery updated successfully!');
      } catch (err) {
        window.tsShowToast(err.message || 'Update failed', true);
      }
    });
  }

  function renderInterests(interests) {
    const quotaBox = document.getElementById('dashInterestQuotaBox');
    const mem = currentMembership || {};
    if (quotaBox) {
      if (mem.interestLimit) {
        const used = mem.interestsUsed || (interests.sent || []).length;
        quotaBox.innerHTML =
          `<div class="alert alert-light border small d-flex flex-wrap justify-content-between align-items-center gap-2 mb-0">` +
          `<span><i class="bi bi-heart text-danger me-1"></i><strong>Basic Plan Quota:</strong> ${used} of ${mem.interestLimit} free Express Interests used.</span>` +
          `<button type="button" class="btn btn-gold btn-sm" data-plan-action="Premium">Upgrade for Unlimited Interests</button>` +
          `</div>`;
      } else {
        quotaBox.innerHTML =
          `<div class="alert alert-success border-0 small mb-0">` +
          `<i class="bi bi-stars me-1"></i><strong>${esc(mem.plan || 'Premium')} Plan Active:</strong> Unlimited Express Interests, verified contacts &amp; direct messaging unlocked.` +
          `</div>`;
      }
    }

    const recBox = document.getElementById('receivedInterestsList');
    const sentBox = document.getElementById('sentInterestsList');
    const rec = interests.received || [];
    const sent = interests.sent || [];
    recBox.innerHTML = rec.length
      ? rec.map(i => `<div class="p-3 rounded-3 bg-light mb-2 d-flex align-items-center gap-3"><img src="${esc(i.sender?.profile_photo || 'assets/images/real/groom-4.jpg')}" width="48" height="48" class="rounded-circle object-fit-cover"><div><strong class="d-block small">${esc(i.sender?.firstName || 'Member')}</strong><small class="text-muted">${esc(i.sender?.city || '')} · ${esc(i.message)}</small></div></div>`).join('')
      : '<p class="text-muted small mb-0">No incoming interests yet.</p>';
    sentBox.innerHTML = sent.length
      ? sent.map(i => `<div class="p-3 rounded-3 bg-light mb-2 d-flex align-items-center gap-3"><img src="${esc(i.target?.profile_photo || 'assets/images/real/bride-2.jpg')}" width="48" height="48" class="rounded-circle object-fit-cover"><div><strong class="d-block small">${esc(i.target?.firstName || 'Member')}</strong><small class="text-muted">${esc(i.target?.city || '')} · Status: ${esc(i.status)}</small></div></div>`).join('')
      : '<p class="text-muted small mb-0">You have not expressed interest in any profile yet.</p>';
  }

  async function loadMessages() {
    const box = document.getElementById('dashMessagesBox');
    const badge = document.getElementById('msgTierBadge');
    if (!box) return;
    const mem = currentMembership || {};
    if (badge) badge.textContent = mem.canMessage ? `${mem.plan} Unlocked` : 'Upgrade Required';
    if (!mem.canMessage) {
      box.innerHTML =
        `<div class="p-3 rounded-3 bg-light border small d-flex flex-wrap justify-content-between align-items-center gap-2">` +
        `<span><i class="bi bi-lock-fill text-danger me-1"></i>Direct member messaging is unlocked on <strong>Premium</strong> and <strong>Assisted</strong> plans.</span>` +
        `<button type="button" class="btn btn-ts btn-sm" data-plan-action="Premium">Upgrade to Premium</button>` +
        `</div>`;
      return;
    }
    try {
      const res = await window.TS_API.getMessages();
      const msgs = res.messages || [];
      box.innerHTML = msgs.length
        ? msgs.map(m =>
            `<div class="p-3 rounded-3 bg-light mb-2 d-flex justify-content-between align-items-start gap-2">` +
            `  <div class="d-flex align-items-center gap-2">` +
            `    <img src="${esc(m.peer?.profile_photo || 'assets/images/real/bride-2.jpg')}" width="40" height="40" class="rounded-circle object-fit-cover">` +
            `    <div>` +
            `      <strong class="small d-block">${m.direction === 'sent' ? 'To ' : 'From '}${esc(m.peer?.firstName || 'Member')}</strong>` +
            `      <span class="small text-dark">${esc(m.text)}</span>` +
            `    </div>` +
            `  </div>` +
            `  <small class="text-muted text-nowrap">${new Date(m.createdAt).toLocaleDateString()}</small>` +
            `</div>`).join('')
        : '<p class="text-muted small mb-0">No messages yet. Open any verified match and click Details to send a message.</p>';
    } catch (e) {
      box.innerHTML = '<p class="text-muted small mb-0">Unable to load messages right now.</p>';
    }
  }

  function initPasswordForm() {
    const form = document.getElementById('changePwForm');
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(form).entries());
      try {
        await window.TS_API.changeMyPassword(payload);
        window.tsShowToast('Password updated successfully!');
        form.reset();
      } catch (err) {
        window.tsShowToast(err.message || 'Password change failed.', true);
      }
    });
  }

  function initLogout() {
    document.getElementById('logoutBtn')?.addEventListener('click', async () => {
      await window.TS_API.logout();
      window.location.href = 'login.html';
    });
  }
})();
