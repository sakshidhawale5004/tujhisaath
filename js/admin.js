/* =========================================================
   Tujhi Saath — Super Admin Dashboard Logic
   ========================================================= */
(function () {
  'use strict';

  const esc = s => window.TS_API.escapeHtml(s);
  let overview = null;
  let activeBlobUrls = [];

  document.addEventListener('DOMContentLoaded', async () => {
    await refreshOverview();
    initTabs();
    initSearchAndFilters();
    initEditUserForm();
    initSettingsForm();
    initLogout();
    if (window.TS_API && window.TS_API.STORAGE_KEY) {
      window.addEventListener('storage', e => {
        if (e.key === window.TS_API.STORAGE_KEY) refreshOverview();
      });
    }
    document.getElementById('editUserModal')?.addEventListener('hidden.bs.modal', () => {
      activeBlobUrls.forEach(url => {
        if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
      });
      activeBlobUrls = [];
    });
  });

  async function refreshOverview() {
    try {
      overview = await window.TS_API.adminGetOverview();
      document.getElementById('adminApp').style.display = 'block';
      document.getElementById('adminGate').style.display = 'none';
      renderKpis();
      renderBreakdownAndActivity();
      renderUsersTable();
      renderMembershipRequestsTable();
      renderInquiriesTable();
      renderPartnersTable();
      hydrateSettingsForm();
    } catch (err) {
      document.getElementById('adminGate').style.display = 'block';
      document.getElementById('adminApp').style.display = 'none';
    }
  }

  function initTabs() {
    document.querySelectorAll('#adminNav .nav-link').forEach(link => {
      link.addEventListener('click', () => {
        document.querySelectorAll('#adminNav .nav-link').forEach(l => l.classList.remove('active'));
        link.classList.add('active');
        const tab = link.dataset.tab;
        document.querySelectorAll('.admin-pane').forEach(p => p.classList.toggle('d-none', p.id !== 'atab-' + tab));
      });
    });
  }

  function renderKpis() {
    const s = overview.stats;
    const cards = [
      { label: 'Total Registrations', val: s.totalUsers, icon: 'bi-people-fill', note: `${s.brides} Brides · ${s.grooms} Grooms` },
      { label: 'Pending ID Approvals', val: s.pendingUsers, icon: 'bi-hourglass-split', note: `${s.activeUsers} Active profiles` },
      { label: 'Plan Upgrade Requests', val: s.pendingMembershipRequests || 0, icon: 'bi-stars', note: `${s.totalMembershipRequests || 0} Total · ${s.newInquiries} New inquiries` },
      { label: 'Approved Partners', val: s.approvedPartners, icon: 'bi-building-check', note: `${s.pendingPartnerships} Pending review` }
    ];
    document.getElementById('adminKpis').innerHTML = cards.map(c => `
      <div class="col-6 col-xl-3">
        <div class="kpi-card">
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <div class="small text-muted fw-semibold">${esc(c.label)}</div>
              <div class="kpi-num mt-1">${esc(c.val)}</div>
            </div>
            <i class="bi ${esc(c.icon)} fs-4 text-danger opacity-75"></i>
          </div>
          <div class="small text-muted mt-2">${esc(c.note)}</div>
        </div>
      </div>`).join('');
  }

  function renderBreakdownAndActivity() {
    const s = overview.stats;
    const total = Math.max(1, s.totalUsers);
    const barRow = (lbl, val, cls) => {
      const pct = Math.round((val / total) * 100);
      return `<div class="mb-3"><div class="d-flex justify-content-between small fw-semibold mb-1"><span>${esc(lbl)}</span><span>${val} (${pct}%)</span></div><div class="progress" style="height:8px"><div class="progress-bar ${cls}" style="width:${pct}%"></div></div></div>`;
    };
    document.getElementById('adminStatsBreakdown').innerHTML =
      barRow('Active & Verified Profiles', s.activeUsers, 'bg-success') +
      barRow('Pending ID Verification', s.pendingUsers, 'bg-warning') +
      barRow('Deactivated Accounts', s.deactivatedUsers, 'bg-danger') +
      barRow('Bride Profiles', s.brides, 'bg-danger bg-opacity-75') +
      barRow('Groom Profiles', s.grooms, 'bg-primary bg-opacity-75');

    const log = overview.activityLog || [];
    document.getElementById('adminActivityList').innerHTML = log.length
      ? log.map(a => `<div class="py-2 border-bottom d-flex justify-content-between gap-2"><span>${esc(a.text)}</span><span class="text-muted text-nowrap">${new Date(a.time).toLocaleDateString()}</span></div>`).join('')
      : '<p class="text-muted mb-0">No activity recorded yet.</p>';
  }

  function initSearchAndFilters() {
    document.getElementById('adminUserSearch')?.addEventListener('input', renderUsersTable);
    document.getElementById('adminUserStatusFilter')?.addEventListener('change', renderUsersTable);
  }

  function renderUsersTable() {
    const q = (document.getElementById('adminUserSearch')?.value || '').trim().toLowerCase();
    const st = document.getElementById('adminUserStatusFilter')?.value || 'all';
    const rows = (overview.users || []).filter(u => {
      const p = u.profile || {};
      const matchSt = st === 'all' || u.status === st;
      const hay = `${p.full_name || ''} ${u.email || ''} ${p.city || ''} ${u.username || ''}`.toLowerCase();
      return matchSt && (!q || hay.includes(q));
    });

    const tbody = document.getElementById('adminUsersBody');
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">No matching users found.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(u => {
      const p = u.profile || {};
      return `
        <tr>
          <td>
            <div class="d-flex align-items-center gap-2">
              <img src="${esc(p.profile_photo || 'assets/images/real/bride-2.jpg')}" width="42" height="42" class="rounded-circle object-fit-cover" style="object-position:center top;">
              <div>
                <strong class="d-block">${esc(p.full_name || u.username)}</strong>
                <small class="text-muted">${esc(u.email)} · ${esc(u.mobile)}</small>
              </div>
            </div>
          </td>
          <td><span class="text-capitalize fw-semibold">${esc(p.profile_for || 'member')}</span><br><small class="text-muted">${esc(p.city || '—')}, ${esc(p.state || '')} · ${esc(p.completionPct || 0)}% complete</small></td>
          <td><span class="status-pill status-${esc(u.verificationStatus)}">${esc(u.verificationStatus)}</span><br><small class="text-muted">${esc(p.id_type || 'N/A')}</small></td>
          <td><span class="status-pill status-${esc(u.status)}">${esc(u.status)}</span></td>
          <td>${esc(u.membershipPlan || 'Basic')}</td>
          <td>
            <div class="d-flex flex-wrap gap-1">
              ${u.status !== 'active' ? `<button class="btn btn-sm btn-success" data-act="approve" data-id="${esc(u.id)}" title="Approve &amp; Activate"><i class="bi bi-check-lg"></i></button>` : ''}
              ${u.status === 'active' ? `<button class="btn btn-sm btn-outline-warning" data-act="deactivate" data-id="${esc(u.id)}" title="Deactivate"><i class="bi bi-pause-circle"></i></button>` : ''}
              <button class="btn btn-sm btn-outline-primary" data-act="edit" data-id="${esc(u.id)}" title="Edit"><i class="bi bi-pencil"></i></button>
              <button class="btn btn-sm btn-outline-danger" data-act="delete" data-id="${esc(u.id)}" title="Delete"><i class="bi bi-trash"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('[data-act]').forEach(btn => btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      const act = btn.dataset.act;
      const user = overview.users.find(x => x.id === id);
      if (!user) return;
      try {
        if (act === 'approve') {
          await window.TS_API.adminUpdateUser(id, { status: 'active', verificationStatus: 'verified' });
          window.tsShowToast('User approved, ID verified & profile activated.');
          await refreshOverview();
        } else if (act === 'deactivate') {
          await window.TS_API.adminUpdateUser(id, { status: 'deactivated' });
          window.tsShowToast('User account deactivated.');
          await refreshOverview();
        } else if (act === 'delete') {
          if (!confirm(`Delete ${user.profile?.full_name || user.username}?`)) return;
          await window.TS_API.adminDeleteUser(id);
          window.tsShowToast('User removed.');
          await refreshOverview();
        } else if (act === 'edit') {
          await openEditUserModal(user);
        }
      } catch (err) {
        window.tsShowToast(err.message || 'Action failed.', true);
      }
    }));
  }

  async function openEditUserModal(u) {
    const f = document.getElementById('editUserModal').querySelector('form');
    const p = u.profile || {};
    f.querySelector('[name="userId"]').value = u.id;
    f.querySelector('[name="full_name"]').value = p.full_name || '';
    f.querySelector('[name="email"]').value = u.email || '';
    f.querySelector('[name="mobile"]').value = u.mobile || '';
    f.querySelector('[name="city"]').value = p.city || '';
    f.querySelector('[name="occupation"]').value = p.occupation || '';
    f.querySelector('[name="status"]').value = u.status || 'pending';
    f.querySelector('[name="verificationStatus"]').value = u.verificationStatus || 'pending';
    f.querySelector('[name="membershipPlan"]').value = u.membershipPlan || 'Basic';
    activeBlobUrls.forEach(url => {
      if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
    });
    activeBlobUrls = [];
    let resolvedDocUrl = p.id_document_url || '';
    if (resolvedDocUrl && window.TS_API.resolveUploadUrl) {
      resolvedDocUrl = await window.TS_API.resolveUploadUrl(resolvedDocUrl);
      if (resolvedDocUrl.startsWith('blob:')) activeBlobUrls.push(resolvedDocUrl);
    }
    const docLink = resolvedDocUrl
      ? `<a href="${esc(resolvedDocUrl)}" target="_blank" rel="noopener" class="ms-2 fw-semibold">Inspect Uploaded ID</a>`
      : '';
    let biodataHtml = '';
    if (p.biodata_document_name || p.biodata_document_url) {
      let resolvedBiodataUrl = p.biodata_document_url || '';
      if (resolvedBiodataUrl && window.TS_API.resolveUploadUrl) {
        resolvedBiodataUrl = await window.TS_API.resolveUploadUrl(resolvedBiodataUrl);
        if (resolvedBiodataUrl.startsWith('blob:')) activeBlobUrls.push(resolvedBiodataUrl);
      }
      const bioLink = resolvedBiodataUrl
        ? `<a href="${esc(resolvedBiodataUrl)}" target="_blank" rel="noopener" class="ms-2 fw-semibold">Inspect Biodata</a>`
        : '';
      biodataHtml = `<div class="mt-1"><strong>Uploaded Biodata:</strong> ${esc(p.biodata_document_name || 'Biodata Document')}${bioLink}</div>`;
    }
    document.getElementById('adminIdVaultInfo').innerHTML =
      `<div><strong>ID Verification Document:</strong> ${esc(p.id_type || 'Not provided')} — ${esc(p.id_document_name || 'N/A')}${docLink}</div>${biodataHtml}`;
    bootstrap.Modal.getOrCreateInstance('#editUserModal').show();
  }

  function initEditUserForm() {
    const f = document.getElementById('adminEditUserForm');
    if (!f) return;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(f);
      const id = fd.get('userId');
      try {
        await window.TS_API.adminUpdateUser(id, {
          email: fd.get('email'),
          mobile: fd.get('mobile'),
          status: fd.get('status'),
          verificationStatus: fd.get('verificationStatus'),
          membershipPlan: fd.get('membershipPlan'),
          profile: {
            full_name: fd.get('full_name'),
            city: fd.get('city'),
            occupation: fd.get('occupation')
          }
        });
        bootstrap.Modal.getOrCreateInstance('#editUserModal').hide();
        window.tsShowToast('User record updated.');
        await refreshOverview();
      } catch (err) {
        window.tsShowToast(err.message || 'Update failed.', true);
      }
    });
  }

  function renderInquiriesTable() {
    const rows = overview.inquiries || [];
    const tbody = document.getElementById('adminInquiriesBody');
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">No inquiries submitted yet.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(q => `
      <tr>
        <td><strong>${esc(q.name)}</strong><br><small class="text-muted">${new Date(q.createdAt).toLocaleDateString()}</small></td>
        <td>${esc(q.phone)}<br><small class="text-muted">${esc(q.email)}</small></td>
        <td><strong class="d-block">${esc(q.subject || 'Inquiry')}</strong><span>${esc(q.message)}</span></td>
        <td><span class="status-pill status-${esc(q.status)}">${esc(q.status)}</span></td>
        <td>
          <div class="d-flex gap-1">
            ${q.status !== 'resolved' ? `<button class="btn btn-sm btn-success" data-inq-res="${esc(q.id)}" title="Mark Resolved"><i class="bi bi-check2-all"></i></button>` : ''}
            <button class="btn btn-sm btn-outline-danger" data-inq-del="${esc(q.id)}" title="Delete"><i class="bi bi-trash"></i></button>
          </div>
        </td>
      </tr>`).join('');

    tbody.querySelectorAll('[data-inq-res]').forEach(b => b.addEventListener('click', async () => {
      try {
        await window.TS_API.adminUpdateInquiry(b.dataset.inqRes, { status: 'resolved' });
        window.tsShowToast('Inquiry marked resolved.');
        await refreshOverview();
      } catch (err) { window.tsShowToast(err.message || 'Update failed.', true); }
    }));
    tbody.querySelectorAll('[data-inq-del]').forEach(b => b.addEventListener('click', async () => {
      try {
        await window.TS_API.adminDeleteInquiry(b.dataset.inqDel);
        window.tsShowToast('Inquiry deleted.');
        await refreshOverview();
      } catch (err) { window.tsShowToast(err.message || 'Delete failed.', true); }
    }));
  }

  function renderPartnersTable() {
    const rows = overview.partnerships || [];
    const tbody = document.getElementById('adminPartnersBody');
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">No partnership applications yet.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(p => `
      <tr>
        <td><strong>${esc(p.org_name)}</strong><br><small class="text-muted">${esc(p.url || '')}</small></td>
        <td>${esc(p.contact_person)}<br><small class="text-muted">${esc(p.phone)} · ${esc(p.email)}</small></td>
        <td>${esc(p.type)}<br><small class="text-muted">${esc(p.city || 'India')}</small></td>
        <td style="max-width:260px">${esc(p.details)}</td>
        <td><span class="status-pill status-${esc(p.status)}">${esc(p.status)}</span></td>
        <td>
          <div class="d-flex gap-1">
            ${p.status !== 'approved' ? `<button class="btn btn-sm btn-success" data-prt-st="approved" data-id="${esc(p.id)}" title="Approve Partner"><i class="bi bi-check-lg"></i></button>` : ''}
            ${p.status !== 'rejected' ? `<button class="btn btn-sm btn-outline-warning" data-prt-st="rejected" data-id="${esc(p.id)}" title="Reject"><i class="bi bi-x-lg"></i></button>` : ''}
            <button class="btn btn-sm btn-outline-danger" data-prt-del="${esc(p.id)}" title="Delete"><i class="bi bi-trash"></i></button>
          </div>
        </td>
      </tr>`).join('');

    tbody.querySelectorAll('[data-prt-st]').forEach(b => b.addEventListener('click', async () => {
      try {
        await window.TS_API.adminUpdatePartnership(b.dataset.id, { status: b.dataset.prtSt });
        window.tsShowToast(`Partnership marked as ${b.dataset.prtSt}.`);
        await refreshOverview();
      } catch (err) { window.tsShowToast(err.message || 'Update failed.', true); }
    }));
    tbody.querySelectorAll('[data-prt-del]').forEach(b => b.addEventListener('click', async () => {
      try {
        await window.TS_API.adminDeletePartnership(b.dataset.prtDel);
        window.tsShowToast('Partnership entry deleted.');
        await refreshOverview();
      } catch (err) { window.tsShowToast(err.message || 'Delete failed.', true); }
    }));
  }

  function renderMembershipRequestsTable() {
    const rows = overview.membershipRequests || [];
    const tbody = document.getElementById('adminMembershipsBody');
    if (!tbody) return;
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">No membership upgrade requests yet.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td><strong>${esc(r.name)}</strong><br><small class="text-muted">${esc(r.email)} · ${esc(r.phone)}</small></td>
        <td><span class="badge rounded-pill ${r.plan === 'Assisted' ? 'text-bg-danger' : 'text-bg-warning text-dark'}">${esc(r.plan)}${r.amount ? ' · ' + esc(r.amount) : ''}</span><br><small class="text-muted">${new Date(r.createdAt).toLocaleDateString()}${r.paymentId ? ' · ' + esc(r.paymentId) : ''}</small></td>
        <td style="max-width:260px"><strong>${esc(r.preferredContact || 'WhatsApp')}</strong><br><span class="text-muted">${esc(r.message || '')}</span></td>
        <td><span class="status-pill status-${esc(r.status)}">${esc(r.status)}</span></td>
        <td>
          <div class="d-flex flex-wrap gap-1">
            ${r.status !== 'approved' ? `<button class="btn btn-sm btn-success" data-mreq-act="approved" data-id="${esc(r.id)}" title="Approve &amp; Activate Plan"><i class="bi bi-check-lg"></i> Activate</button>` : ''}
            ${r.status === 'pending' ? `<button class="btn btn-sm btn-outline-primary" data-mreq-act="contacted" data-id="${esc(r.id)}" title="Mark Contacted"><i class="bi bi-telephone"></i></button>` : ''}
            ${r.status !== 'rejected' ? `<button class="btn btn-sm btn-outline-warning" data-mreq-act="rejected" data-id="${esc(r.id)}" title="Reject"><i class="bi bi-x-lg"></i></button>` : ''}
            <button class="btn btn-sm btn-outline-danger" data-mreq-del="${esc(r.id)}" title="Delete"><i class="bi bi-trash"></i></button>
          </div>
        </td>
      </tr>`).join('');

    tbody.querySelectorAll('[data-mreq-act]').forEach(btn => btn.addEventListener('click', async () => {
      try {
        await window.TS_API.adminUpdateMembershipRequest(btn.dataset.id, { status: btn.dataset.mreqAct });
        window.tsShowToast(btn.dataset.mreqAct === 'approved' ? 'Membership plan activated for user!' : `Request marked as ${btn.dataset.mreqAct}.`);
        await refreshOverview();
      } catch (err) { window.tsShowToast(err.message || 'Update failed.', true); }
    }));
    tbody.querySelectorAll('[data-mreq-del]').forEach(btn => btn.addEventListener('click', async () => {
      try {
        await window.TS_API.adminDeleteMembershipRequest(btn.dataset.mreqDel);
        window.tsShowToast('Membership request deleted.');
        await refreshOverview();
      } catch (err) { window.tsShowToast(err.message || 'Delete failed.', true); }
    }));
  }

  function hydrateSettingsForm() {
    const s = overview.settings || {};
    const f = document.getElementById('adminSettingsForm');
    if (!f) return;
    ['heroHeading', 'heroSubcopy', 'announcementBanner', 'phone', 'whatsapp', 'email', 'officeAddress'].forEach(k => {
      const inp = f.querySelector(`[name="${k}"]`);
      if (inp) inp.value = s[k] || '';
    });
    const sw = document.getElementById('reqApprovalSwitch');
    if (sw) sw.checked = s.requireAdminApproval !== false;

    const plansBox = document.getElementById('adminPlansEditor');
    if (plansBox && Array.isArray(s.plans)) {
      plansBox.innerHTML = s.plans.map((p, idx) => `
        <div class="col-md-4">
          <div class="p-3 border rounded-3 bg-light">
            <strong class="d-block mb-2">${esc(p.name)}</strong>
            <label class="form-label small mb-1">Badge (optional)</label>
            <input class="form-control form-control-sm mb-2" data-plan-badge="${idx}" value="${esc(p.badge || '')}">
            <label class="form-label small mb-1">Price Text</label>
            <input class="form-control form-control-sm mb-2" data-plan-price="${idx}" value="${esc(p.price)}">
            <label class="form-label small mb-1">Validity Note</label>
            <input class="form-control form-control-sm mb-2" data-plan-val="${idx}" value="${esc(p.validity || '')}">
            <label class="form-label small mb-1">Button Text</label>
            <input class="form-control form-control-sm mb-2" data-plan-cta="${idx}" value="${esc(p.cta || '')}">
            <label class="form-label small mb-1">Features (one per line)</label>
            <textarea class="form-control form-control-sm" rows="4" data-plan-feat="${idx}">${esc((p.features || []).join('\n'))}</textarea>
          </div>
        </div>`).join('');
    }
  }

  function initSettingsForm() {
    const f = document.getElementById('adminSettingsForm');
    if (!f) return;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(f);
      const patch = Object.fromEntries(fd.entries());
      patch.requireAdminApproval = !!document.getElementById('reqApprovalSwitch')?.checked;
      const plans = JSON.parse(JSON.stringify(overview.settings.plans || []));
      plans.forEach((p, idx) => {
        const bg = f.querySelector(`[data-plan-badge="${idx}"]`);
        const pr = f.querySelector(`[data-plan-price="${idx}"]`);
        const vl = f.querySelector(`[data-plan-val="${idx}"]`);
        const ct = f.querySelector(`[data-plan-cta="${idx}"]`);
        const ft = f.querySelector(`[data-plan-feat="${idx}"]`);
        if (bg) p.badge = bg.value.trim();
        if (pr) p.price = pr.value.trim();
        if (vl) p.validity = vl.value.trim();
        if (ct) p.cta = ct.value.trim();
        if (ft) p.features = ft.value.split('\n').map(x => x.trim()).filter(Boolean);
      });
      patch.plans = plans;
      try {
        await window.TS_API.adminSaveSettings(patch);
        window.tsShowToast('Website content & settings saved!');
        await refreshOverview();
      } catch (err) {
        window.tsShowToast(err.message || 'Failed to save settings.', true);
      }
    });
  }

  function initLogout() {
    document.getElementById('adminLogoutBtn')?.addEventListener('click', async () => {
      await window.TS_API.logout();
      window.location.href = 'login.html';
    });
  }
})();
