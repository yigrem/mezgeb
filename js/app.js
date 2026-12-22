/* DIGITAL EMPLOYEE PORTAL v3.0 — Slim Core Orchestrator */

window.App = (() => {
  const C = window.PORTAL_CONFIG;
  const U = window.PortalUtils;
  const $ = U.$;

  const state = {
    user: null,
    view: 'home',
    profileId: null,
    settings: { ...C.DEFAULT_SETTINGS },
    data: { employees: [], history: [], departments: [], groups: [], teams: [], roles: [], grades: [], permissions: [], requests: [], notifications: [], loginAudits: [] },
    visibleEmpCols: [...C.DEFAULT_VISIBLE_EMP_COLS],
    empFilters: { search: '', dept: '', group: '', team: '', role: '', grade: '', gender: '', status: '' },
    selectedEmpIds: new Set(),
    chartMetric: 'status',
    chartStyle: 'bars',
    reportCols: ['Employee ID', 'Full Name', 'Gender', 'Department ID', 'Role ID', 'Employment Status'],
    reportFilters: { search: '', dept: '', group: '', team: '', role: '', grade: '', gender: '', status: '' },
    reportCustomHeaders: '',
    reportTitle: 'Employee Directory Report',
    reportHeader: 'Digital Media & Contact Center',
    reportFooter: 'Generated from Digital Employee Portal',
    auditFilters: { todayOnly: true, date: '', eventType: '', search: '' },
    pagination: {},
    modalCtx: null,
  };

  function toast(msg, type = '') {
    const el = $('toast');
    el.textContent = msg;
    el.className = 'toast show ' + type;
    setTimeout(() => el.classList.remove('show'), 3400);
  }

  function openModal(id) { $(id).classList.add('open'); }
  function closeModal(id) { $(id).classList.remove('open'); }

  function isAdmin() {
    if (!state.user) return false;
    if (state.user.isAdmin) return true;
    const id = String(state.user['Employee ID'] || '').trim().toUpperCase();
    if (id === 'EMP-0001') return true;
    const roleId = String(state.user['Role ID'] || '').trim().toUpperCase();
    if (roleId === 'ROL-001') return true;
    const role = (state.data.roles || []).find((r) => String(r['Role ID'] || '').trim().toUpperCase() === roleId);
    if (!role) return false;
    return (String(role['Role Name'] || '') + ' ' + String(role['Category'] || '')).toLowerCase().includes('admin');
  }

  function canAccess(table, action) {
    if (isAdmin()) return true;
    const roleId = String(state.user?.['Role ID'] || '').trim().toUpperCase();
    const perm = (state.data.permissions || []).find((p) => String(p['Role ID'] || '').trim().toUpperCase() === roleId && String(p['Module']).toLowerCase() === table.toLowerCase());
    if (!perm) return false;
    const map = { view: 'Can View', create: 'Can Create', update: 'Can Update', delete: 'Can Delete', approve: 'Can Approve', export: 'Can Export', reset: 'Can Reset Password' };
    return String(perm[map[action]] || '').toUpperCase() === 'TRUE';
  }

  function getScopedEmployees() { return state.data.employees || []; }

  function getPagination(key) {
    if (!state.pagination[key]) state.pagination[key] = { page: 1, pageSize: 15 };
    return state.pagination[key];
  }
  function setPage(key, page) { getPagination(key).page = Number(page); renderView(); }
  function setPageSize(key, size) { const p = getPagination(key); p.pageSize = Number(size); p.page = 1; renderView(); }

  function refName(table, id) {
    if (!id) return '—';
    const meta = C.TABLES[table];
    const row = (state.data[table] || []).find((r) => String(r[meta?.pk] || '').trim().toUpperCase() === String(id).trim().toUpperCase());
    if (!row) return id;
    return row['Full Name'] || row['Department Name'] || row['Group Name'] || row['Team Name'] || row['Role Name'] || row['Grade Name'] || id;
  }

  function applyBranding(settings, theme) {
    const root = document.documentElement;
    root.style.setProperty('--primary', settings.brand_primary_color || '#68BF70');
    root.style.setProperty('--secondary', settings.brand_secondary_color || '#FAA24B');
    root.style.setProperty('--tertiary', settings.brand_tertiary_color || '#FFFFFF');
    const uiFont = settings.font_family || 'Segoe UI';
    const expFont = settings.export_font_family || 'Times New Roman';
    root.style.setProperty('--font-family', `"${uiFont}", system-ui, -apple-system, Arial, sans-serif`);
    root.style.setProperty('--export-font-family', `"${expFont}", Times, serif`);
    const activeTheme = theme || localStorage.getItem('dep_v3_theme') || settings.default_theme || 'Light';
    root.setAttribute('data-theme', activeTheme);
    $('themeToggleBtn').textContent = `Theme: ${activeTheme}`;
  }

  function applyRoleVisibility() {
    const admin = isAdmin();
    document.querySelectorAll('[data-admin-only="true"]').forEach((el) => el.classList.toggle('hidden', !admin));
  }

  function updateCounts() {
    $('count-employees').textContent = getScopedEmployees().length;
    $('count-requests').textContent = (state.data.requests || []).length;
    const unread = (state.data.notifications || []).filter((n) => String(n['Is Read']).toUpperCase() !== 'TRUE').length;
    $('notifBadge').textContent = unread;
    $('notifBadge').classList.toggle('hidden', unread === 0);
  }

  const _ctx = { state, isAdmin, canAccess, getScopedEmployees, getPagination, refName };

  async function syncAll(silent = false) {
    try {
      const res = await window.PortalAPI.post({ action: 'all' }, 'Syncing data from Google Sheet...');
      Object.keys(res.data || {}).forEach((k) => { state.data[k] = res.data[k]; });
      if (res.settings) state.settings = { ...C.DEFAULT_SETTINGS, ...res.settings };
      if (typeof res.isAdmin === 'boolean' && state.user) state.user.isAdmin = res.isAdmin;
      applyBranding(state.settings, state.user?.['Theme Preference']);
      applyRoleVisibility();
      updateCounts();
      renderView();
      if (!silent) toast('Synced successfully', 'success');
    } catch (err) {
      toast('Sync failed: ' + err.message, 'error');
    }
  }

  function enterApp(userObj) {
    state.user = userObj;
    $('authScreen').classList.add('hidden');
    $('forcePwdScreen').classList.add('hidden');
    $('appShell').classList.remove('hidden');
    $('sidebarUserLabel').textContent = `${userObj['Full Name'] || userObj['Employee ID']} (${userObj['Role Name'] || userObj['Role ID'] || 'User'})`;
    applyBranding(state.settings, userObj['Theme Preference']);
    applyRoleVisibility();
    updateCounts();
    renderView();
  }

  function forceSignOut(reason) {
    window.PortalAPI.setToken('');
    state.user = null;
    $('appShell').classList.add('hidden');
    $('forcePwdScreen').classList.add('hidden');
    $('authScreen').classList.remove('hidden');
    if (reason) toast(reason, 'error');
  }

  function switchView(view) {
    if (['org', 'rbac', 'settings', 'audits'].includes(view) && !isAdmin()) {
      toast('Restricted: Admin access only.', 'error');
      return;
    }
    state.view = view;
    $('sidebar').classList.remove('open');
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    renderView();
  }

  function renderView() {
    updateCounts();
    const titles = {
      home: ['Home & Dashboard', 'Contact Center & demographic overview'],
      employees: ['Employee List', 'Pick headers, filter, paginate & batch update'],
      profile: ['Employee Profile', 'Structured details, photo upload & history'],
      requests: ['Requests Queue', 'Responsible-person workflow & transfers'],
      reports: ['Custom Reports', 'Filtered table builder & multi-format exports'],
      org: ['Organization Details', 'Departments, Groups, Teams, Roles & Grades'],
      rbac: ['Role Rights Matrix', 'Grouped permissions per Role (Admin-locked)'],
      settings: ['Platform Settings', 'Password policy, fonts & staff plans'],
      audits: ['Login Audits', 'Today-by-default timestamps, filters & pagination'],
    };
    const [t, s] = titles[state.view] || titles.home;
    $('pageTitle').textContent = t;
    $('pageSub').textContent = s;

    const c = $('viewContainer');
    if (state.view === 'home') return window.HomeView.render(c, _ctx);
    if (state.view === 'employees') return window.EmployeesView.renderList(c, _ctx);
    if (state.view === 'profile') return window.EmployeesView.renderProfile(c, _ctx, state.profileId);
    if (state.view === 'requests') return window.RequestsView.render(c, _ctx);
    if (state.view === 'reports') return window.ReportsView.render(c, _ctx);
    if (state.view === 'org') return window.AdminView.renderOrg(c, _ctx);
    if (state.view === 'rbac') return window.AdminView.renderRbac(c, _ctx);
    if (state.view === 'settings') return window.AdminView.renderSettings(c, _ctx);
    if (state.view === 'audits') return window.AdminView.renderAudits(c, _ctx);
  }

  // --- Filter / Selection / Chart Handlers ---
  function setChartOpt(k, v) { state[k] = v; renderView(); }
  function setEmpFilter(k, v) { state.empFilters[k] = v; getPagination('employees').page = 1; renderView(); }
  function resetEmpFilters() { state.empFilters = { search: '', dept: '', group: '', team: '', role: '', grade: '', gender: '', status: '' }; getPagination('employees').page = 1; renderView(); }
  function toggleEmpSelect(id, checked) { if (checked) state.selectedEmpIds.add(id); else state.selectedEmpIds.delete(id); renderView(); }
  function toggleEmpSelectPage(checked) {
    const filtered = window.EmployeesView.getFiltered(_ctx);
    const pg = getPagination('employees');
    const meta = U.paginate(filtered, pg.page, pg.pageSize);
    meta.rows.forEach((r) => { const id = String(r['Employee ID']); if (checked) state.selectedEmpIds.add(id); else state.selectedEmpIds.delete(id); });
    renderView();
  }
  function clearEmpSelection() { state.selectedEmpIds.clear(); renderView(); }

  async function applyBatchUpdate() {
    const ids = [...state.selectedEmpIds];
    const updates = {
      'Department ID': $('batchDept')?.value || '',
      'Group ID': $('batchGroup')?.value || '',
      'Team ID': $('batchTeam')?.value || '',
      'Role ID': $('batchRole')?.value || '',
      'Grade ID': $('batchGrade')?.value || '',
      'Supervisor ID': $('batchSup')?.value || '',
      'Employment Status': $('batchStatus')?.value || '',
    };
    Object.keys(updates).forEach((k) => { if (!updates[k]) delete updates[k]; });
    if (!Object.keys(updates).length) return toast('Choose at least one field to update.', 'error');
    if (!confirm(`Apply batch update to ${ids.length} selected employee(s)?`)) return;
    try {
      const res = await window.PortalAPI.post({ action: 'batchUpdateEmployees', employeeIds: ids, updates, reason: 'Batch update from Employee List' }, `Updating ${ids.length} employee(s)...`);
      state.selectedEmpIds.clear();
      await syncAll(true);
      toast(`Updated ${res.updatedCount} employee(s)!`, 'success');
    } catch (err) { toast(err.message, 'error'); }
  }

  function setReportFilter(k, v) { state.reportFilters[k] = v; getPagination('reports').page = 1; renderView(); }
  function setReportMeta(k, v) { state[k] = v; renderView(); }
  function toggleReportCol(cName, checked) {
    if (checked && !state.reportCols.includes(cName)) state.reportCols.push(cName);
    else if (!checked) state.reportCols = state.reportCols.filter((x) => x !== cName);
    renderView();
  }

  function toggleAuditToday() { state.auditFilters.todayOnly = !state.auditFilters.todayOnly; getPagination('audits').page = 1; renderView(); }
  function setAuditFilter(k, v) { state.auditFilters[k] = v; getPagination('audits').page = 1; renderView(); }
  function resetAuditFilters() { state.auditFilters = { todayOnly: true, date: '', eventType: '', search: '' }; getPagination('audits').page = 1; renderView(); }

  function toggleMenu(ev, id) {
    ev.stopPropagation();
    document.querySelectorAll('.action-menu.open').forEach((m) => { if (m.id !== id) m.classList.remove('open'); });
    $(id)?.classList.toggle('open');
  }

  function openColumnChooser() {
    const allowed = C.EMPLOYEE_COLUMNS.filter((c) => isAdmin() || !['National ID', 'Pension Number', 'Salary'].includes(c));
    $('columnChooserGrid').innerHTML = allowed.map((col) => `<label class="check-item"><input type="checkbox" value="${U.esc(col)}" ${state.visibleEmpCols.includes(col) ? 'checked' : ''} /> ${U.esc(col)}</label>`).join('');
    openModal('columnModal');
  }
  function applyColumnSelection() {
    const chosen = [...$('columnChooserGrid').querySelectorAll('input:checked')].map((i) => i.value);
    state.visibleEmpCols = chosen.length ? chosen : [...C.DEFAULT_VISIBLE_EMP_COLS];
    closeModal('columnModal');
    renderView();
  }

  function openProfile(empId) { state.profileId = empId; switchView('profile'); }

  function showHistory(empId) {
    const rows = (state.data.history || []).filter((h) => String(h['Employee ID']).toUpperCase() === String(empId).toUpperCase());
    $('profileHistSlot').innerHTML = rows.length ? `<div class="table-wrap"><table><thead><tr><th>Change Type</th><th>Effective Date</th><th>End Date</th><th>Department</th><th>Role</th><th>Grade</th><th>Reason</th></tr></thead><tbody>${
      rows.map((h) => `<tr><td>${U.esc(h['Change Type'])}</td><td>${U.esc(h['Effective Date'])}</td><td>${U.esc(h['End Date'] || '—')}</td><td>${U.esc(refName('departments', h['Department ID']))}</td><td>${U.esc(refName('roles', h['Role ID']))}</td><td>${U.esc(refName('grades', h['Grade ID']))}</td><td>${U.esc(h['Reason'] || '—')}</td></tr>`).join('')
    }</tbody></table></div>` : '<div class="muted-note">No history records found.</div>';
  }

  async function handlePhotoUpload(ev, empId) {
    const file = ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    try {
      const { base64Data, mimeType } = await U.compressImage(file, 500, 0.82);
      const res = await window.PortalAPI.post({ action: 'uploadProfilePhoto', employeeId: empId, base64Data, mimeType }, 'Uploading compressed photo to Drive...');
      const emp = (state.data.employees || []).find((e) => String(e['Employee ID']).toUpperCase() === String(empId).toUpperCase());
      if (emp) emp['Photo URL'] = res.photoUrl;
      toast('Profile photo uploaded!', 'success');
      renderView();
    } catch (err) { toast('Photo upload failed: ' + err.message, 'error'); }
  }

  function openReqStatus(id, st, currentResp) {
    $('reqStatusId').value = id;
    $('reqNewStatus').value = st || 'In Progress';
    $('reqMandatoryRemark').value = '';
    const emps = state.data.employees || [];
    $('reqResponsibleSelect').innerHTML = emps.map((e) => {
      const eid = String(e['Employee ID']);
      return `<option value="${U.esc(eid)}" ${eid.toUpperCase() === String(currentResp).toUpperCase() ? 'selected' : ''}>${U.esc(e['Full Name'] || eid)} (${U.esc(eid)})</option>`;
    }).join('');
    openModal('reqStatusModal');
  }

  function openRecordModal(table, id = null, presetEmpId = '', presetRoleId = '') {
    const meta = C.TABLES[table];
    if (!meta) return;
    state.modalCtx = { table, id };
    const existing = id ? (state.data[table] || []).find((r) => String(r[meta.pk]) === String(id)) : {};
    $('recordModalTitle').textContent = `${id ? 'Edit' : 'Add'} ${meta.title}`;
    $('recordFormFields').innerHTML = meta.fields.map((f) => {
      let val = existing?.[f.key] ?? '';
      if (!id && f.key === 'Employee ID' && presetEmpId) val = presetEmpId;
      if (!id && f.key === 'Role ID' && presetRoleId) val = presetRoleId;
      let input = '';
      if (f.ref) {
        const refMeta = C.TABLES[f.ref];
        const refOpts = (state.data[f.ref] || []).map((r) => {
          const rVal = r[refMeta.pk];
          const rLbl = r['Full Name'] || r['Department Name'] || r['Group Name'] || r['Team Name'] || r['Role Name'] || r['Grade Name'] || rVal;
          return `<option value="${U.esc(rVal)}" ${String(val) === String(rVal) ? 'selected' : ''}>${U.esc(rLbl)} (${U.esc(rVal)})</option>`;
        }).join('');
        input = `<select name="${U.esc(f.key)}" ${f.required ? 'required' : ''}><option value="">— Select —</option>${refOpts}</select>`;
      } else if (f.type === 'select') {
        input = `<select name="${U.esc(f.key)}" ${f.required ? 'required' : ''}>${f.options.map((o) => `<option value="${U.esc(o)}" ${String(val) === String(o) ? 'selected' : ''}>${U.esc(o)}</option>`).join('')}</select>`;
      } else if (f.type === 'textarea') {
        input = `<textarea name="${U.esc(f.key)}" rows="3" ${f.required ? 'required' : ''}>${U.esc(val)}</textarea>`;
      } else {
        input = `<input type="${f.type || 'text'}" name="${U.esc(f.key)}" value="${U.esc(val)}" ${f.required ? 'required' : ''} />`;
      }
      return `<div class="field ${f.full ? 'full' : ''}"><label>${U.esc(f.label)}${f.required ? ' <span class="req">*</span>' : ''}</label>${input}</div>`;
    }).join('') + (table === 'requests' ? `<div class="field full"><label>Upload Attachment (optional, saved to Drive)</label><input type="file" id="reqAttachmentFile" /></div>` : '');
    openModal('recordModal');
  }

  async function deleteRecord(table, id) {
    if (!confirm(`Delete ${id} from ${table}?`)) return;
    try {
      await window.PortalAPI.post({ action: 'delete', table, id }, 'Deleting record...');
      await syncAll(true);
      toast('Deleted.', 'success');
    } catch (err) { toast(err.message, 'error'); }
  }

  async function resetPassword(empId) {
    if (!confirm(`Reset password for ${empId} to default?`)) return;
    try {
      await window.PortalAPI.post({ action: 'resetPassword', targetEmployeeId: empId, remark: 'Reset via portal' }, 'Resetting password...');
      await syncAll(true);
      toast(`Password reset for ${empId}`, 'success');
    } catch (err) { toast(err.message, 'error'); }
  }

  async function deactivateEmployee(empId) {
    if (!confirm(`Mark ${empId} as Terminated?`)) return;
    try {
      await window.PortalAPI.post({ action: 'promote', id: empId, updates: { 'Employment Status': 'Terminated', 'Termination Date': C.TODAY }, history: { changeType: 'Termination', effectiveDate: C.TODAY, reason: 'Deactivated via portal' } }, 'Deactivating employee...');
      await syncAll(true);
      toast(`${empId} deactivated`, 'success');
    } catch (err) { toast(err.message, 'error'); }
  }

  async function saveSettingsForm(ev, category) {
    ev.preventDefault();
    const entries = [...new FormData(ev.target).entries()];
    try {
      for (const [k, v] of entries) {
        await window.PortalAPI.post({ action: 'upsertSetting', key: k, category, value: v }, 'Saving settings...');
        state.settings[k] = v;
      }
      applyBranding(state.settings, state.user?.['Theme Preference']);
      toast('Settings saved!', 'success');
      renderView();
    } catch (err) { toast(err.message, 'error'); }
  }

  async function markAllNotifsRead() {
    try {
      await window.PortalAPI.post({ action: 'markNotificationsRead' }, 'Updating notifications...');
      await syncAll(true);
      closeModal('notifModal');
    } catch (err) { toast(err.message, 'error'); }
  }

  function validatePassword(pwd) {
    const min = parseInt(state.settings.password_min_length || '8', 10);
    return {
      len: pwd.length >= min,
      upper: state.settings.password_require_upper !== 'FALSE' ? /[A-Z]/.test(pwd) : true,
      lower: state.settings.password_require_lower !== 'FALSE' ? /[a-z]/.test(pwd) : true,
      special: state.settings.password_require_special !== 'FALSE' ? /[^A-Za-z0-9]/.test(pwd) : true,
    };
  }

  function init() {
    applyBranding(state.settings);
    document.addEventListener('click', () => {
      document.querySelectorAll('.action-menu.open, .multiselect-panel.open').forEach((m) => m.classList.remove('open'));
    });
    document.querySelectorAll('.nav-btn').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.view)));
    $('menuToggle').addEventListener('click', () => $('sidebar').classList.toggle('open'));

    $('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = $('loginError');
      errEl.classList.add('hidden');
      try {
        const res = await window.PortalAPI.post({
          action: 'login',
          username: $('loginUsername').value.trim(),
          password: $('loginPassword').value,
        }, 'Signing in...');
        window.PortalAPI.setToken(res.sessionToken);
        state.settings = { ...C.DEFAULT_SETTINGS, ...(res.settings || {}) };
        state.user = res.user;
        await syncAll(true);
        if (res.user['Must Change Password']) {
          $('authScreen').classList.add('hidden');
          $('forcePwdScreen').classList.remove('hidden');
          $('polMinLen').textContent = state.settings.password_min_length;
        } else {
          enterApp(res.user);
        }
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    });

    $('newPwd').addEventListener('input', (e) => {
      const checks = validatePassword(e.target.value);
      Object.keys(checks).forEach((k) => {
        const li = document.querySelector(`#policyChecklist li[data-rule="${k}"]`);
        if (li) li.classList.toggle('ok', checks[k]);
      });
    });

    $('forcePwdForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const p1 = $('newPwd').value, p2 = $('confirmPwd').value;
      if (p1 !== p2) { $('forcePwdError').textContent = 'Passwords do not match.'; $('forcePwdError').classList.remove('hidden'); return; }
      try {
        await window.PortalAPI.post({ action: 'changePassword', employeeId: state.user['Employee ID'], newPassword: p1 }, 'Updating password...');
        enterApp(state.user);
        toast('Password updated!', 'success');
      } catch (err) { $('forcePwdError').textContent = err.message; $('forcePwdError').classList.remove('hidden'); }
    });

    $('recordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.modalCtx) return;
      const { table, id } = state.modalCtx;
      const rec = Object.fromEntries(new FormData(e.target).entries());
      try {
        if (table === 'requests') {
          const fileInput = $('reqAttachmentFile');
          if (fileInput && fileInput.files && fileInput.files[0]) {
            const fData = await U.readFileBase64(fileInput.files[0]);
            const up = await window.PortalAPI.post({ action: 'uploadRequestAttachment', ...fData }, 'Uploading request attachment...');
            rec['Document URL'] = up.fileUrl;
          }
        }
        await window.PortalAPI.post({ action: id ? 'update' : 'create', table, id, record: rec }, 'Saving record...');
        closeModal('recordModal');
        await syncAll(true);
        toast('Saved successfully!', 'success');
      } catch (err) { toast(err.message, 'error'); }
    });

    $('reqStatusForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await window.PortalAPI.post({
          action: 'updateRequestStatus',
          id: $('reqStatusId').value,
          status: $('reqNewStatus').value,
          responsibleEmployeeId: $('reqResponsibleSelect').value,
          remark: $('reqMandatoryRemark').value.trim(),
        }, 'Updating request & notifying...');
        closeModal('reqStatusModal');
        await syncAll(true);
        toast('Request updated!', 'success');
      } catch (err) { toast(err.message, 'error'); }
    });

    $('themeToggleBtn').addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'Dark' ? 'Light' : 'Dark';
      localStorage.setItem('dep_v3_theme', next);
      applyBranding(state.settings, next);
      if (state.user) window.PortalAPI.post({ action: 'saveThemePreference', theme: next }, 'Saving theme...').catch(() => {});
    });

    $('syncBtn').addEventListener('click', () => syncAll(false));
    $('notifBtn').addEventListener('click', () => {
      const list = (state.data.notifications || []).slice().reverse();
      $('notifList').innerHTML = list.length ? list.map((n) => `
        <div class="notif-item ${String(n['Is Read']).toUpperCase() !== 'TRUE' ? 'unread' : ''}">
          <div class="notif-title">${U.esc(n['Title'])}</div>
          <div class="notif-msg">${U.esc(n['Message'])}</div>
          <div class="notif-time">${U.esc(n['Created At'])}</div>
        </div>`).join('') : '<div class="empty-state">No notifications.</div>';
      openModal('notifModal');
    });

    $('logoutBtn').addEventListener('click', async () => {
      try { await window.PortalAPI.post({ action: 'logout' }, 'Signing out...'); } catch (_) {}
      forceSignOut('');
    });
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    _ctx, closeModal, forceSignOut, switchView,
    setPage, setPageSize, setChartOpt,
    setEmpFilter, resetEmpFilters, toggleEmpSelect, toggleEmpSelectPage, clearEmpSelection, applyBatchUpdate,
    setReportFilter, setReportMeta, toggleReportCol,
    toggleAuditToday, setAuditFilter, resetAuditFilters,
    toggleMenu, openColumnChooser, applyColumnSelection,
    openProfile, showHistory, handlePhotoUpload,
    openReqStatus, openRecordModal, deleteRecord, resetPassword, deactivateEmployee,
    saveSettingsForm, markAllNotifsRead,
  };
})();
