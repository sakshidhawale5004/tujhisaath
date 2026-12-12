/* =========================================================
   Tujhi Saath — Private Member Dashboard Logic
   ========================================================= */
(function () {
  'use strict';

  const esc = s => window.TS_API.escapeHtml(s);
  let currentUser = null;
  let pendingPhotoData = '';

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
      if (currentUser.role === 'super_admin') {
        window.location.href = 'admin.html';
        return;
      }
      document.getElementById('dashApp').style.display = 'block';
      document.getElementById('dashGate').style.display = 'none';
      renderHeader(meRes);
      renderInterests(meRes.interests || { sent: [], received: [] });
      hydrateProfileForm(currentUser);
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
        document.getElementById('dmPhoto').src = m.profile_photo;
        document.getElementById('dmName').textContent = `${m.full_name} (${m.age} yrs)`;
        document.getElementById('dmSub').textContent = `${m.roleTag} · ${m.height} · ${m.marital_status} · ${m.religion}${m.community ? ' · ' + m.community : ''}`;
        document.getElementById('dmAbout').textContent = m.about || '';
        document.getElementById('dmDetails').innerHTML =
          `<div><strong>Location:</strong> ${esc(m.city)}, ${esc(m.state)}</div>` +
          `<div><strong>Education:</strong> ${esc(m.education)}</div>` +
          `<div><strong>Occupation:</strong> ${esc(m.occupation)}${m.company ? ' at ' + esc(m.company) : ''}</div>` +
          `<div><strong>Family:</strong> ${esc(m.family_type || 'Traditional')} · Mother tongue: ${esc(m.mother_tongue || 'Marathi')}</div>`;
        document.getElementById('dmContactBox').innerHTML = m.contactUnlocked
          ? `<div class="alert alert-success small mb-0"><strong>Verified Contact (${esc(currentUser.membershipPlan)} Plan):</strong><br>Mobile: ${esc(m.mobile)} · Email: ${esc(m.email)}</div>`
          : `<div class="alert alert-warning small mb-0">Contact details are available on Premium &amp; Assisted plans. <a href="inquiry.html?plan=Premium">Enquire to upgrade</a></div>`;
        bootstrap.Modal.getOrCreateInstance('#dashMatchModal').show();
      }));

      grid.querySelectorAll('[data-dm-int]').forEach(b => b.addEventListener('click', async () => {
        try {
          const r = await window.TS_API.expressInterest(b.dataset.dmInt);
          window.tsShowToast(r.alreadySent ? 'Already expressed interest.' : 'Interest sent to family!');
          const me = await window.TS_API.getMe();
          renderInterests(me.interests);
        } catch (err) {
          window.tsShowToast(err.message, true);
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

  function hydrateProfileForm(u) {
    const f = document.getElementById('editProfileForm');
    const p = u.profile || {};
    f.querySelector('[name="mobile"]').value = u.mobile || '';
    for (const el of f.querySelectorAll('input[name],select[name],textarea[name]')) {
      if (el.name === 'mobile') continue;
      if (p[el.name] !== undefined) el.value = p[el.name];
    }
  }

  function initEditForm() {
    const inp = document.getElementById('dashPhotoInput');
    if (inp) {
      inp.addEventListener('change', async () => {
        if (inp.files[0]) pendingPhotoData = await window.tsFileToDataUrl(inp.files[0], true);
      });
    }
    const form = document.getElementById('editProfileForm');
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(form).entries());
      if (pendingPhotoData) payload.profile_photo_data = pendingPhotoData;
      try {
        const res = await window.TS_API.updateMyProfile(payload);
        currentUser = res.user;
        pendingPhotoData = '';
        renderHeader({ user: res.user });
        window.tsShowToast('Profile updated successfully!');
      } catch (err) {
        window.tsShowToast(err.message || 'Update failed', true);
      }
    });
  }

  function renderInterests(interests) {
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
