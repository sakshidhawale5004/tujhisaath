/* =========================================================
   Tujhi Saath — Super Admin Dashboard Logic
   ========================================================= */
(function () {
  'use strict';

  const esc = s => window.TS_API.escapeHtml(s);
  let overview = null;
  let activeBlobUrls = [];
  let selectedUserIds = new Set();
  let autoRefreshTimer = null;

  document.addEventListener('DOMContentLoaded', async () => {
    await refreshOverview();
    initTabs();
    initTopControls();
    initSearchAndFilters();
    initLoginFilters();
    initBulkActions();
    initEditUserForm();
    initAddUserForm();
    initSettingsForm();
    initLogout();
    startAutoRefresh();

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

  function formatRelativeTime(iso) {
    if (!iso) return '—';
    const ms = Date.now() - new Date(iso).getTime();
    if (Number.isNaN(ms)) return '—';
    if (ms < 60000) return 'Just now';
    const mins = Math.floor(ms / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString();
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  }

  function methodIcon(method) {
    const m = String(method || '').toLowerCase();
    if (m.includes('google')) return '<i class="bi bi-google text-danger"></i>';
    if (m.includes('mobile')) return '<i class="bi bi-phone text-primary"></i>';
    if (m.includes('email')) return '<i class="bi bi-envelope text-warning"></i>';
    return '<i class="bi bi-key text-secondary"></i>';
  }

  function switchTab(tabName) {
    document.querySelectorAll('#adminNav .nav-link').forEach(l => l.classList.toggle('active', l.dataset.tab === tabName));
    document.querySelectorAll('.admin-pane').forEach(p => p.classList.toggle('d-none', p.id !== 'atab-' + tabName));
  }

  async function refreshOverview(isBackground = false) {
    try {
      const next = await window.TS_API.adminGetOverview();
      overview = next;
      document.getElementById('adminApp').style.display = 'block';
      document.getElementById('adminGate').style.display = 'none';
      renderSyncBanner();
      renderSidebarBadges();
      renderKpis();
      renderTrendChart();
      renderBreakdownAndActivity();
      renderInsightsBox();
      renderUsersTable();
      renderLoginMonitor();
      renderMembershipRequestsTable();
      renderInquiriesTable();
      renderPartnersTable();
      if (!isBackground) hydrateSettingsForm();
      const lbl = document.getElementById('adminLastSyncedLabel');
      if (lbl) lbl.textContent = `Last synced: ${new Date().toLocaleTimeString()}`;
    } catch (err) {
      if (!isBackground) {
        document.getElementById('adminGate').style.display = 'block';
        document.getElementById('adminApp').style.display = 'none';
      }
    }
  }

  function startAutoRefresh() {
    if (autoRefreshTimer) clearInterval(autoRefreshTimer);
    autoRefreshTimer = setInterval(() => {
      const sw = document.getElementById('adminAutoRefreshSwitch');
      if (!sw || !sw.checked) return;
      if (document.querySelector('.modal.show')) return;
      const activePane = document.querySelector('.admin-pane:not(.d-none)');
      if (activePane && activePane.id === 'atab-settings') return;
      refreshOverview(true);
    }, 15000);
  }

  function initTopControls() {
    document.getElementById('adminRefreshBtn')?.addEventListener('click', async () => {
      await refreshOverview(false);
      window.tsShowToast('Dashboard refreshed.');
    });
    document.getElementById('openCloudSetupBtn')?.addEventListener('click', () => {
      bootstrap.Modal.getOrCreateInstance('#cloudSetupModal').show();
    });
    document.getElementById('openAddUserBtn')?.addEventListener('click', () => {
      openAddUserModal();
    });
  }

  function renderSyncBanner() {
    const info = overview.storageInfo || {};
    const pill = document.getElementById('adminSyncPill');
    const txt = document.getElementById('adminSyncText');
    const setupBtn = document.getElementById('openCloudSetupBtn');
    if (!pill || !txt) return;
    if (info.cloudConfigured) {
      pill.className = 'sync-pill is-cloud';
      txt.textContent = 'Cloud Sync Active · Upstash Redis / Vercel KV';
      setupBtn?.classList.add('d-none');
    } else if (info.type === 'file') {
      pill.className = 'sync-pill is-cloud';
      txt.textContent = 'Local Full-Stack Server · data/db.json';
      setupBtn?.classList.add('d-none');
    } else {
      pill.className = 'sync-pill is-local';
      txt.textContent = 'Browser-Only Preview Mode (Local Storage)';
      setupBtn?.classList.remove('d-none');
    }
  }

  function renderSidebarBadges() {
    const s = overview.stats || {};
    const setBadge = (id, count) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (count > 0) {
        el.textContent = String(count);
        el.classList.remove('d-none');
      } else {
        el.classList.add('d-none');
      }
    };
    setBadge('navBadgeUsers', s.pendingUsers || 0);
    setBadge('navBadgeLogins', (s.incompleteLeads || 0) + (s.logins24h || 0));
    setBadge('navBadgeMemberships', s.pendingMembershipRequests || 0);
    setBadge('navBadgeInquiries', s.newInquiries || 0);
    setBadge('navBadgePartners', s.pendingPartnerships || 0);
  }

  function initTabs() {
    document.querySelectorAll('#adminNav .nav-link').forEach(link => {
      link.addEventListener('click', () => switchTab(link.dataset.tab));
    });
    document.querySelectorAll('[data-jump-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.jumpTab));
    });
  }

  function renderKpis() {
    const s = overview.stats;
    const cards = [
      {
        label: 'Total Registrations',
        val: s.totalUsers,
        icon: 'bi-people-fill',
        note: `${s.brides} Brides · ${s.grooms} Grooms · ${s.avgCompletionPct || 0}% avg profile`
      },
      {
        label: 'Pending ID Approvals',
        val: s.pendingUsers,
        icon: 'bi-hourglass-split',
        note: `${s.activeUsers} Active · ${s.deactivatedUsers} Deactivated`
      },
      {
        label: 'Member Logins (24h)',
        val: s.logins24h || 0,
        icon: 'bi-box-arrow-in-right',
        note: `${s.totalLogins || 0} Total logins · ${s.incompleteLeads || 0} Sign-in leads`
      },
      {
        label: 'Upgrades & Inquiries',
        val: (s.pendingMembershipRequests || 0) + (s.newInquiries || 0),
        icon: 'bi-stars',
        note: `${s.pendingMembershipRequests || 0} Upgrades · ${s.newInquiries} New inquiries · ${s.approvedPartners} Partners`
      }
    ];
    document.getElementById('adminKpis').innerHTML = cards.map(c => `
      <div class="col-6 col-xl-3">
        <div class="kpi-card h-100">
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

  function renderTrendChart() {
    const el = document.getElementById('adminTrendChart');
    if (!el) return;
    const series = (overview.stats && overview.stats.dailySeries) || [];
    if (!series.length) {
      el.innerHTML = '<p class="text-muted small mb-0">No activity recorded yet.</p>';
      return;
    }
    const maxVal = Math.max(1, ...series.flatMap(d => [d.registrations, d.logins, d.leads]));
    const barHeight = v => (v > 0 ? Math.max(10, Math.round((v / maxVal) * 104)) : 4);
    el.innerHTML = `
      <div class="ts-bar-chart">
        ${series.map(d => `
          <div class="ts-bar-col" title="${esc(d.date)}: ${d.registrations} registrations, ${d.logins} logins, ${d.leads} leads">
            <div class="small text-muted" style="font-size:0.7rem;">${d.registrations}/${d.logins}/${d.leads}</div>
            <div class="ts-bar-pair">
              <div class="ts-bar is-reg" style="height:${barHeight(d.registrations)}px"></div>
              <div class="ts-bar is-login" style="height:${barHeight(d.logins)}px"></div>
              <div class="ts-bar is-lead" style="height:${barHeight(d.leads)}px"></div>
            </div>
            <div class="small fw-semibold">${esc(d.label)}</div>
          </div>`).join('')}
      </div>`;
  }

  function renderBreakdownAndActivity() {
    const s = overview.stats;
    const total = Math.max(1, s.totalUsers);
    const barRow = (lbl, val, cls) => {
      const pct = Math.round((val / total) * 100);
      return `<div class="mb-2"><div class="d-flex justify-content-between small fw-semibold mb-1"><span>${esc(lbl)}</span><span>${val} (${pct}%)</span></div><div class="progress" style="height:7px"><div class="progress-bar ${cls}" style="width:${pct}%"></div></div></div>`;
    };
    const plans = s.planCounts || { Basic: 0, Premium: 0, Assisted: 0 };
    document.getElementById('adminStatsBreakdown').innerHTML =
      barRow('Active & Verified Profiles', s.activeUsers, 'bg-success') +
      barRow('Pending ID Verification', s.pendingUsers, 'bg-warning') +
      barRow('Deactivated Accounts', s.deactivatedUsers, 'bg-danger') +
      barRow('Bride Profiles', s.brides, 'bg-danger bg-opacity-75') +
      barRow('Groom Profiles', s.grooms, 'bg-primary bg-opacity-75') +
      `<hr class="my-3"><div class="d-flex flex-wrap gap-2 small">
        <span class="badge rounded-pill text-bg-light border text-dark">Basic: ${plans.Basic || 0}</span>
        <span class="badge rounded-pill text-bg-warning text-dark">Premium: ${plans.Premium || 0}</span>
        <span class="badge rounded-pill text-bg-danger">Assisted: ${plans.Assisted || 0}</span>
      </div>`;

    const log = overview.activityLog || [];
    document.getElementById('adminActivityList').innerHTML = log.length
      ? log.slice(0, 14).map(a => `
        <div class="py-2 border-bottom d-flex justify-content-between align-items-start gap-2">
          <span>${esc(a.text)}</span>
          <span class="text-muted text-nowrap" title="${esc(formatDateTime(a.time))}">${esc(formatRelativeTime(a.time))}</span>
        </div>`).join('')
      : '<p class="text-muted mb-0">No activity recorded yet.</p>';
  }

  function renderInsightsBox() {
    const el = document.getElementById('adminInsightsBox');
    if (!el) return;
    const s = overview.stats || {};
    const lm = s.loginMethods || {};
    const totalLogins = Math.max(1, Object.values(lm).reduce((a, b) => a + b, 0));
    const methodRows = ['Mobile OTP', 'Google', 'Email OTP', 'Password'].map(m => {
      const count = lm[m] || 0;
      const pct = Math.round((count / totalLogins) * 100);
      return `<div class="mb-2"><div class="d-flex justify-content-between small mb-1"><span>${methodIcon(m)} <strong class="ms-1">${esc(m)}</strong></span><span>${count}</span></div><div class="progress" style="height:6px"><div class="progress-bar bg-warning" style="width:${pct}%"></div></div></div>`;
    }).join('');
    const cities = s.topCities || [];
    const cityHtml = cities.length
      ? cities.map(c => `<span class="badge rounded-pill text-bg-light border text-dark">${esc(c.city)} (${c.count})</span>`).join(' ')
      : '<span class="text-muted small">No city data yet.</span>';

    el.innerHTML = `
      <div class="mb-3">${methodRows}</div>
      <hr class="my-3">
      <div class="small fw-semibold mb-2">Top Registered Cities</div>
      <div class="d-flex flex-wrap gap-2">${cityHtml}</div>`;
  }

  function initSearchAndFilters() {
    ['adminUserSearch', 'adminUserStatusFilter', 'adminUserGenderFilter', 'adminUserPlanFilter', 'adminUserSort'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', renderUsersTable);
    });
    document.getElementById('exportUsersCsvBtn')?.addEventListener('click', exportFilteredUsersCsv);
  }

  function getFilteredUsers() {
    const q = (document.getElementById('adminUserSearch')?.value || '').trim().toLowerCase();
    const st = document.getElementById('adminUserStatusFilter')?.value || 'all';
    const gd = document.getElementById('adminUserGenderFilter')?.value || 'all';
    const pl = document.getElementById('adminUserPlanFilter')?.value || 'all';
    const sortBy = document.getElementById('adminUserSort')?.value || 'newest';

    const list = (overview.users || []).filter(u => {
      const p = u.profile || {};
      if (st !== 'all' && u.status !== st) return false;
      if (gd !== 'all' && p.profile_for !== gd) return false;
      if (pl !== 'all' && (u.membershipPlan || 'Basic') !== pl) return false;
      const hay = `${p.full_name || ''} ${u.email || ''} ${u.mobile || ''} ${p.city || ''} ${p.caste || ''} ${u.username || ''}`.toLowerCase();
      return !q || hay.includes(q);
    });

    return list.sort((a, b) => {
      if (sortBy === 'lastLogin') {
        const ta = a.lastLoginAt ? new Date(a.lastLoginAt).getTime() : 0;
        const tb = b.lastLoginAt ? new Date(b.lastLoginAt).getTime() : 0;
        return tb - ta;
      }
      if (sortBy === 'mostLogins') return (b.loginCount || 0) - (a.loginCount || 0);
      if (sortBy === 'completion') return ((b.profile?.completionPct) || 0) - ((a.profile?.completionPct) || 0);
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }

  function updateBulkBar() {
    const bar = document.getElementById('adminBulkBar');
    const cnt = document.getElementById('adminBulkCount');
    if (!bar || !cnt) return;
    const validIds = new Set((overview?.users || []).map(u => u.id));
    for (const id of [...selectedUserIds]) {
      if (!validIds.has(id)) selectedUserIds.delete(id);
    }
    cnt.textContent = String(selectedUserIds.size);
    bar.classList.toggle('d-none', selectedUserIds.size === 0);
  }

  function initBulkActions() {
    document.getElementById('adminUsersSelectAll')?.addEventListener('change', e => {
      const checked = e.target.checked;
      const rows = getFilteredUsers();
      rows.forEach(u => {
        if (checked) selectedUserIds.add(u.id);
        else selectedUserIds.delete(u.id);
      });
      renderUsersTable();
    });
    document.getElementById('adminBulkClearBtn')?.addEventListener('click', () => {
      selectedUserIds.clear();
      renderUsersTable();
    });
    document.querySelectorAll('[data-bulk-act]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ids = [...selectedUserIds];
        if (!ids.length) return;
        const action = btn.dataset.bulkAct;
        if (action === 'delete' && !confirm(`Delete ${ids.length} selected member(s)? This cannot be undone.`)) return;
        try {
          const res = await window.TS_API.adminBulkUsers(ids, action);
          selectedUserIds.clear();
          window.tsShowToast(`Updated ${res.affected || ids.length} member(s).`);
          await refreshOverview();
        } catch (err) {
          window.tsShowToast(err.message || 'Bulk action failed.', true);
        }
      });
    });
  }

  function renderUsersTable() {
    const rows = getFilteredUsers();
    const tbody = document.getElementById('adminUsersBody');
    const selectAll = document.getElementById('adminUsersSelectAll');
    if (selectAll) {
      selectAll.checked = rows.length > 0 && rows.every(u => selectedUserIds.has(u.id));
    }
    updateBulkBar();

    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">No matching users found.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(u => {
      const p = u.profile || {};
      const defaultImg = p.profile_for === 'groom' ? 'assets/images/real/groom-4.jpg' : 'assets/images/real/bride-2.jpg';
      const checked = selectedUserIds.has(u.id) ? 'checked' : '';
      const lastLoginHtml = u.lastLoginAt
        ? `<div class="fw-semibold">${esc(formatRelativeTime(u.lastLoginAt))}</div><div class="d-flex flex-wrap align-items-center gap-1 mt-1"><span class="method-badge">${methodIcon(u.lastLoginMethod)} ${esc(u.lastLoginMethod || 'Login')}</span><span class="badge text-bg-light border">${u.loginCount || 1}x</span></div>`
        : '<span class="text-muted">Never logged in</span>';
      return `
        <tr>
          <td><input type="checkbox" class="form-check-input" data-user-chk="${esc(u.id)}" ${checked}></td>
          <td>
            <div class="d-flex align-items-center gap-2">
              <img src="${esc(p.profile_photo || defaultImg)}" width="42" height="42" class="rounded-circle object-fit-cover" style="object-position:center top;">
              <div>
                <strong class="d-block">${esc(p.full_name || u.username)}</strong>
                <small class="text-muted d-block">${esc(u.email)} · ${esc(u.mobile || '—')}</small>
                <small class="text-muted">Joined ${esc(formatRelativeTime(u.createdAt))}${u.registeredVia ? ' · via ' + esc(u.registeredVia) : ''}</small>
              </div>
            </div>
          </td>
          <td>
            <span class="text-capitalize fw-semibold">${esc(p.profile_for || 'member')}</span> · <small>${esc(p.religion || '')}${p.caste ? ' (' + esc(p.caste) + ')' : ''}</small><br>
            <small class="text-muted">${esc(p.city || '—')}, ${esc(p.state || '')} · ${esc(p.completionPct || 0)}% complete</small>
          </td>
          <td>${lastLoginHtml}</td>
          <td><span class="status-pill status-${esc(u.verificationStatus)}">${esc(u.verificationStatus)}</span><br><small class="text-muted">${esc(p.id_type || 'N/A')}</small></td>
          <td>
            <span class="status-pill status-${esc(u.status)}">${esc(u.status)}</span><br>
            <small class="fw-semibold text-dark">${esc(u.membershipPlan || 'Basic')}</small>
          </td>
          <td>
            <div class="d-flex flex-wrap gap-1">
              ${u.status !== 'active' ? `<button class="btn btn-sm btn-success" data-act="approve" data-id="${esc(u.id)}" title="Approve &amp; Activate"><i class="bi bi-check-lg"></i></button>` : ''}
              ${u.status === 'active' ? `<button class="btn btn-sm btn-outline-warning" data-act="deactivate" data-id="${esc(u.id)}" title="Deactivate"><i class="bi bi-pause-circle"></i></button>` : ''}
              <button class="btn btn-sm btn-outline-primary" data-act="edit" data-id="${esc(u.id)}" title="Inspect &amp; Edit"><i class="bi bi-eye"></i></button>
              <button class="btn btn-sm btn-outline-danger" data-act="delete" data-id="${esc(u.id)}" title="Delete"><i class="bi bi-trash"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('[data-user-chk]').forEach(chk => {
      chk.addEventListener('change', () => {
        if (chk.checked) selectedUserIds.add(chk.dataset.userChk);
        else selectedUserIds.delete(chk.dataset.userChk);
        updateBulkBar();
        if (selectAll) selectAll.checked = rows.length > 0 && rows.every(u => selectedUserIds.has(u.id));
      });
    });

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
          selectedUserIds.delete(id);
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

  function initLoginFilters() {
    ['loginLogSearch', 'loginLogMethodFilter', 'loginLogOutcomeFilter', 'loginIncludeAdmin', 'leadStatusFilter'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(el.tagName === 'INPUT' && el.type !== 'checkbox' ? 'input' : 'change', renderLoginMonitor);
    });
    document.getElementById('exportLoginsCsvBtn')?.addEventListener('click', exportLoginLogsCsv);
    document.getElementById('clearLoginLogsBtn')?.addEventListener('click', async () => {
      if (!confirm('Clear login event history? User login counts will remain intact.')) return;
      try {
        await window.TS_API.adminClearLoginLogs();
        window.tsShowToast('Login logs cleared.');
        await refreshOverview();
      } catch (err) {
        window.tsShowToast(err.message || 'Failed to clear logs.', true);
      }
    });
  }

  function getFilteredLoginLogs() {
    const q = (document.getElementById('loginLogSearch')?.value || '').trim().toLowerCase();
    const method = document.getElementById('loginLogMethodFilter')?.value || 'all';
    const outcome = document.getElementById('loginLogOutcomeFilter')?.value || 'all';
    const includeAdmin = Boolean(document.getElementById('loginIncludeAdmin')?.checked);
    return (overview.loginLogs || []).filter(l => {
      if (!includeAdmin && l.role === 'super_admin') return false;
      if (method !== 'all' && l.method !== method) return false;
      if (outcome !== 'all' && l.outcome !== outcome) return false;
      const hay = `${l.name || ''} ${l.email || ''} ${l.mobile || ''} ${l.username || ''} ${l.device || ''}`.toLowerCase();
      return !q || hay.includes(q);
    });
  }

  function renderLoginMonitor() {
    const s = overview.stats || {};
    const kpisBox = document.getElementById('adminLoginKpis');
    if (kpisBox) {
      const items = [
        { label: 'Total Member Logins', val: s.totalLogins || 0, icon: 'bi-box-arrow-in-right' },
        { label: 'Logins (Last 24h)', val: s.logins24h || 0, icon: 'bi-clock-history' },
        { label: 'Unique Members Logged In', val: s.uniqueLoggedInUsers || 0, icon: 'bi-person-check-fill' },
        { label: 'Incomplete Sign-In Leads', val: s.incompleteLeads || 0, icon: 'bi-person-exclamation' }
      ];
      kpisBox.innerHTML = items.map(c => `
        <div class="col-6 col-xl-3">
          <div class="kpi-card">
            <div class="d-flex justify-content-between align-items-start">
              <div>
                <div class="small text-muted fw-semibold">${esc(c.label)}</div>
                <div class="kpi-num mt-1">${esc(c.val)}</div>
              </div>
              <i class="bi ${esc(c.icon)} fs-4 text-danger opacity-75"></i>
            </div>
          </div>
        </div>`).join('');
    }

    const logs = getFilteredLoginLogs();
    const logsBody = document.getElementById('adminLoginLogsBody');
    if (logsBody) {
      if (!logs.length) {
        logsBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">No login events recorded for this filter yet.</td></tr>';
      } else {
        logsBody.innerHTML = logs.map(l => {
          const outcomeLabel = l.outcome === 'success' ? 'Signed In' : (l.outcome === 'lead_unregistered' ? 'Needs Registration' : 'Blocked');
          return `
            <tr>
              <td>
                <strong class="d-block">${esc(l.name || 'Visitor')}</strong>
                <small class="text-muted">${esc(l.email || '')}${l.email && l.mobile ? ' · ' : ''}${esc(l.mobile || '')}</small>
              </td>
              <td><span class="method-badge">${methodIcon(l.method)} ${esc(l.method)}</span></td>
              <td><span class="status-pill status-${esc(l.outcome)}">${esc(outcomeLabel)}</span></td>
              <td><span class="status-pill status-${esc(l.userStatus || 'pending')}">${esc(l.userStatus || '—')}</span></td>
              <td><small class="text-muted">${esc(l.device || 'Browser')}</small></td>
              <td>
                <div class="fw-semibold">${esc(formatRelativeTime(l.time))}</div>
                <small class="text-muted">${esc(formatDateTime(l.time))}</small>
              </td>
            </tr>`;
        }).join('');
      }
    }

    const leadFilter = document.getElementById('leadStatusFilter')?.value || 'all';
    const leads = (overview.authLeads || []).filter(l => leadFilter === 'all' || l.status === leadFilter);
    const leadsBody = document.getElementById('adminAuthLeadsBody');
    if (leadsBody) {
      if (!leads.length) {
        leadsBody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">No sign-in leads recorded yet.</td></tr>';
      } else {
        leadsBody.innerHTML = leads.map(l => {
          const waDigits = String((l.countryCode || '+91') + (l.mobile || '')).replace(/\D/g, '');
          return `
            <tr>
              <td><strong>${esc(l.name || 'Visitor')}</strong></td>
              <td>
                ${l.email ? `<div class="small">${esc(l.email)}</div>` : ''}
                ${l.mobile ? `<div class="small text-muted">${esc(l.countryCode || '+91')} ${esc(l.mobile)}</div>` : ''}
              </td>
              <td><span class="method-badge">${methodIcon(l.source)} ${esc(l.source)}</span></td>
              <td><span class="badge text-bg-light border">${esc(l.attemptsCount || 1)}</span></td>
              <td>
                <div class="fw-semibold">${esc(formatRelativeTime(l.lastSeenAt))}</div>
                <small class="text-muted">${esc(formatDateTime(l.lastSeenAt))}</small>
              </td>
              <td><span class="status-pill status-${esc(l.status)}">${esc(l.status === 'converted' ? 'Converted' : 'Incomplete')}</span></td>
              <td>
                <div class="d-flex flex-wrap gap-1">
                  ${l.status !== 'converted' ? `<button class="btn btn-sm btn-ts" data-lead-onboard="${esc(l.id)}" title="Onboard Member"><i class="bi bi-person-plus me-1"></i>Onboard</button>` : ''}
                  ${waDigits.length >= 10 ? `<a href="https://wa.me/${esc(waDigits)}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-success" title="WhatsApp"><i class="bi bi-whatsapp"></i></a>` : ''}
                  <button class="btn btn-sm btn-outline-danger" data-lead-del="${esc(l.id)}" title="Delete Lead"><i class="bi bi-trash"></i></button>
                </div>
              </td>
            </tr>`;
        }).join('');

        leadsBody.querySelectorAll('[data-lead-onboard]').forEach(btn => btn.addEventListener('click', () => {
          const lead = (overview.authLeads || []).find(x => x.id === btn.dataset.leadOnboard);
          if (lead) openAddUserModal(lead);
        }));
        leadsBody.querySelectorAll('[data-lead-del]').forEach(btn => btn.addEventListener('click', async () => {
          try {
            await window.TS_API.adminDeleteLead(btn.dataset.leadDel);
            window.tsShowToast('Lead removed.');
            await refreshOverview();
          } catch (err) {
            window.tsShowToast(err.message || 'Delete failed.', true);
          }
        }));
      }
    }
  }

  async function openEditUserModal(u) {
    const f = document.getElementById('editUserModal').querySelector('form');
    const p = u.profile || {};
    const defaultImg = p.profile_for === 'groom' ? 'assets/images/real/groom-4.jpg' : 'assets/images/real/bride-2.jpg';

    document.getElementById('editModalPhoto').src = p.profile_photo || defaultImg;
    document.getElementById('editModalTitle').textContent = p.full_name || u.username;
    document.getElementById('editModalMeta').textContent =
      `@${u.username} · ${p.profile_for === 'groom' ? 'Groom' : 'Bride'} · ${p.completionPct || 0}% complete · ${u.loginCount || 0} login(s)` +
      (u.lastLoginAt ? ` · Last login ${formatRelativeTime(u.lastLoginAt)} (${u.lastLoginMethod})` : '');

    f.querySelector('[name="userId"]').value = u.id;
    f.querySelector('[name="full_name"]').value = p.full_name || '';
    f.querySelector('[name="email"]').value = u.email || '';
    f.querySelector('[name="mobile"]').value = u.mobile || '';
    f.querySelector('[name="city"]').value = p.city || '';
    f.querySelector('[name="occupation"]').value = p.occupation || '';
    f.querySelector('[name="status"]').value = u.status || 'pending';
    f.querySelector('[name="verificationStatus"]').value = u.verificationStatus || 'pending';
    f.querySelector('[name="membershipPlan"]').value = u.membershipPlan || 'Basic';
    f.querySelector('[name="adminNotes"]').value = u.adminNotes || '';

    const galStrip = document.getElementById('adminEditGalleryStrip');
    const photos = Array.isArray(p.photos) ? p.photos.filter(Boolean) : [];
    if (galStrip) {
      if (photos.length) {
        galStrip.classList.remove('d-none');
        galStrip.innerHTML = photos.map((src, i) => `<img src="${esc(src)}" alt="Photo ${i + 1}">`).join('');
      } else {
        galStrip.classList.add('d-none');
        galStrip.innerHTML = '';
      }
    }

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

    const fullFields = [
      ['DOB / Height', [p.dob, p.height].filter(Boolean).join(' · ')],
      ['Marital Status', p.marital_status],
      ['Religion / Caste', [p.religion, p.caste, p.sub_caste].filter(Boolean).join(' · ')],
      ['Mother Tongue / Diet', [p.mother_tongue, p.diet].filter(Boolean).join(' · ')],
      ['Education', [p.education, p.degree].filter(Boolean).join(' · ')],
      ['Income / Company', [p.income, p.company].filter(Boolean).join(' · ')],
      ['Father / Mother', [p.father_name, p.mother_name].filter(Boolean).join(' / ')],
      ['Native Place / Family', [p.native_place, p.family_type].filter(Boolean).join(' · ')],
      ['Registered At', formatDateTime(u.createdAt)]
    ];
    const fullBox = document.getElementById('adminProfileFullView');
    if (fullBox) {
      fullBox.innerHTML = fullFields.map(([k, v]) =>
        `<div class="kv-box"><div class="text-muted" style="font-size:0.72rem">${esc(k)}</div><div class="fw-semibold">${esc(v || '—')}</div></div>`
      ).join('') + (p.about ? `<div class="kv-box" style="grid-column:1/-1"><div class="text-muted" style="font-size:0.72rem">About &amp; Partner Expectations</div><div>${esc(p.about)}</div></div>` : '');
    }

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
          adminNotes: fd.get('adminNotes'),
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

  function openAddUserModal(prefillLead = null) {
    const f = document.getElementById('adminAddUserForm');
    if (!f) return;
    f.classList.remove('was-validated');
    f.reset();
    if (prefillLead) {
      f.querySelector('[name="full_name"]').value = prefillLead.name || '';
      f.querySelector('[name="email"]').value = prefillLead.email || '';
      f.querySelector('[name="mobile"]').value = prefillLead.mobile || '';
      f.querySelector('[name="adminNotes"]').value = `Onboarded from ${prefillLead.source || 'Sign-in'} Lead`;
    }
    bootstrap.Modal.getOrCreateInstance('#addUserModal').show();
  }

  function initAddUserForm() {
    const f = document.getElementById('adminAddUserForm');
    if (!f) return;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (!f.checkValidity()) { f.classList.add('was-validated'); return; }
      const payload = Object.fromEntries(new FormData(f).entries());
      try {
        await window.TS_API.adminCreateUser(payload);
        bootstrap.Modal.getOrCreateInstance('#addUserModal').hide();
        window.tsShowToast('Member profile created!');
        await refreshOverview();
      } catch (err) {
        window.tsShowToast(err.message || 'Could not create member.', true);
      }
    });
  }

  function csvCell(val) {
    let s = String(val == null ? '' : val);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  }

  function downloadCsv(filename, headers, rows) {
    const lines = [headers.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportFilteredUsersCsv() {
    const rows = getFilteredUsers();
    const headers = ['ID', 'Full Name', 'Username', 'Email', 'Mobile', 'Gender', 'City', 'State', 'Religion', 'Caste', 'Occupation', 'Status', 'ID Verification', 'Plan', 'Completion %', 'Logins', 'Last Login', 'Registered At'];
    const data = rows.map(u => {
      const p = u.profile || {};
      return [
        u.id, p.full_name || '', u.username, u.email, u.mobile || '', p.profile_for || '',
        p.city || '', p.state || '', p.religion || '', p.caste || '', p.occupation || '',
        u.status, u.verificationStatus, u.membershipPlan || 'Basic', p.completionPct || 0,
        u.loginCount || 0, u.lastLoginAt || '', u.createdAt || ''
      ];
    });
    downloadCsv(`tujhi-saath-members-${new Date().toISOString().slice(0, 10)}.csv`, headers, data);
    window.tsShowToast(`Exported ${rows.length} member(s) to CSV.`);
  }

  function exportLoginLogsCsv() {
    const rows = getFilteredLoginLogs();
    const headers = ['Name', 'Email', 'Mobile', 'Method', 'Outcome', 'Account Status', 'Device', 'Timestamp'];
    const data = rows.map(l => [l.name, l.email, l.mobile, l.method, l.outcome, l.userStatus, l.device, l.time]);
    downloadCsv(`tujhi-saath-logins-${new Date().toISOString().slice(0, 10)}.csv`, headers, data);
    window.tsShowToast(`Exported ${rows.length} login event(s) to CSV.`);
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
