/* DIGITAL EMPLOYEE PORTAL v2.1 — Application Controller */

window.App = (() => {
  const C = window.PORTAL_CONFIG;
  const $ = (id) => document.getElementById(id);

  // Add permissions table schema for editable RBAC modal
  C.TABLES.permissions = {
    title: 'Role Permission',
    pk: 'Permission ID',
    fields: [
      { key: 'Permission ID', label: 'Permission ID (blank=auto)' },
      { key: 'Role ID', label: 'Role', ref: 'roles', required: true },
      { key: 'Module', label: 'Module', type: 'select', required: true, options: ['home', 'employees', 'profile', 'requests', 'reports', 'org', 'rbac', 'settings', 'audits'] },
      { key: 'Can View', label: 'Can View', type: 'select', options: ['TRUE', 'FALSE'] },
      { key: 'Can Create', label: 'Can Create', type: 'select', options: ['TRUE', 'FALSE'] },
      { key: 'Can Update', label: 'Can Update', type: 'select', options: ['TRUE', 'FALSE'] },
      { key: 'Can Delete', label: 'Can Delete', type: 'select', options: ['TRUE', 'FALSE'] },
      { key: 'Can Approve', label: 'Can Approve', type: 'select', options: ['TRUE', 'FALSE'] },
      { key: 'Can Export', label: 'Can Export', type: 'select', options: ['TRUE', 'FALSE'] },
      { key: 'Can Reset Password', label: 'Can Reset Password', type: 'select', options: ['TRUE', 'FALSE'] },
      { key: 'Data Scope', label: 'Data Scope', type: 'select', required: true, options: ['Own', 'Team', 'Group', 'Department', 'All'] },
    ],
  };

  const state = {
    view: 'home',
    user: null,
    settings: { ...C.DEFAULT_SETTINGS },
    data: structuredClone(C.PREVIEW_DATA),
    visibleEmpCols: JSON.parse(localStorage.getItem('dep_v2_emp_cols') || 'null') || [...C.DEFAULT_VISIBLE_EMP_COLS],
    editing: null,
    selectedEmpId: null,
    dashMetric: 'dept_gender',
    dashChart: 'stacked',
    reportCols: [...C.DEFAULT_VISIBLE_EMP_COLS],
    reportFilters: { search: '', dept: '', group: '', team: '', role: '', grade: '', gender: '', status: '' },
    reportBlanks: 'Signature, Remark',
    reportTitle: 'Department Employee Roster',
    reportHeader: 'Digital Employee Portal — Confidential',
    reportFooter: 'Generated on ' + C.TODAY,
  };

  function esc(v) {
    return String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function toast(msg, type = '') {
    const el = $('toast');
    el.textContent = msg;
    el.className = 'toast show ' + type;
    setTimeout(() => el.classList.remove('show'), 3200);
  }

  function openModal(id) { $(id).classList.add('open'); }
  function closeModal(id) { $(id).classList.remove('open'); }

  function isAdmin() {
    if (!state.user) return false;
    if (state.user.isAdmin) return true;
    const roleId = String(state.user['Role ID'] || '').toUpperCase();
    if (roleId === 'ROL-001') return true;
    const role = (state.data.roles || []).find((r) => String(r['Role ID']).toUpperCase() === roleId);
    if (!role) return false;
    return (String(role['Role Name'] || '') + ' ' + String(role['Category'] || '')).toLowerCase().includes('admin');
  }

  function canAccess(table, action) {
    if (isAdmin()) return true;
    const roleId = String(state.user?.['Role ID'] || '');
    const perm = (state.data.permissions || []).find((p) => String(p['Role ID']) === roleId && String(p['Module']) === table);
    if (!perm) return false;
    const colMap = { view: 'Can View', create: 'Can Create', update: 'Can Update', delete: 'Can Delete', approve: 'Can Approve', export: 'Can Export', reset: 'Can Reset Password' };
    return String(perm[colMap[action]] || '').toUpperCase() === 'TRUE';
  }

  function getScopedEmployees() {
    const all = state.data.employees || [];
    if (isAdmin()) return all;
    const roleId = String(state.user?.['Role ID'] || '');
    const perm = (state.data.permissions || []).find((p) => String(p['Role ID']) === roleId && String(p['Module']) === 'employees');
    const scope = perm?.['Data Scope'] || 'Own';
    if (scope === 'All') return all;
    if (scope === 'Department') return all.filter((e) => e['Department ID'] === state.user['Department ID']);
    if (scope === 'Group') return all.filter((e) => e['Group ID'] === state.user['Group ID']);
    if (scope === 'Team') return all.filter((e) => e['Team ID'] === state.user['Team ID']);
    return all.filter((e) => String(e['Employee ID']) === String(state.user?.['Employee ID']));
  }

  function applyBranding(settings, theme) {
    const root = document.documentElement;
    root.style.setProperty('--primary', settings.brand_primary_color || '#68BF70');
    root.style.setProperty('--secondary', settings.brand_secondary_color || '#FAA24B');
    root.style.setProperty('--tertiary', settings.brand_tertiary_color || '#FFFFFF');
    if (settings.font_family) root.style.setProperty('--font-family', `"${settings.font_family}", Times, serif`);
    const activeTheme = theme || localStorage.getItem('dep_v2_theme') || settings.default_theme || 'Light';
    root.setAttribute('data-theme', activeTheme);
    $('themeToggleBtn').textContent = `Theme: ${activeTheme}`;
  }

  function applyRoleVisibility() {
    const admin = isAdmin();
    document.querySelectorAll('[data-admin-only="true"]').forEach((el) => {
      el.classList.toggle('hidden', !admin);
    });
  }

  function refName(table, id) {
    if (!id) return '—';
    const meta = C.TABLES[table];
    const row = (state.data[table] || []).find((r) => String(r[meta?.pk]) === String(id));
    if (!row) return id;
    return row['Full Name'] || row['Department Name'] || row['Group Name'] || row['Team Name'] || row['Role Name'] || row['Grade Name'] || id;
  }

  function badge(val) {
    const s = String(val || '—');
    const l = s.toLowerCase();
    if (['active', 'approved', 'completed', 'login success', 'true', 'yes'].includes(l)) return `<span class="badge badge-green">${esc(s)}</span>`;
    if (['new', 'in progress', 'pending', 'escalated', 'probation', 'on leave', 'account locked'].includes(l)) return `<span class="badge badge-orange">${esc(s)}</span>`;
    if (['inactive', 'terminated', 'resigned', 'cancelled', 'rejected', 'locked', 'expired', 'login failed', 'false', 'no'].includes(l)) return `<span class="badge badge-red">${esc(s)}</span>`;
    return `<span class="badge badge-gray">${esc(s)}</span>`;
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

  function updateCounts() {
    $('count-employees').textContent = getScopedEmployees().length;
    $('count-requests').textContent = (state.data.requests || []).length;
    const unread = (state.data.notifications || []).filter((n) => String(n['Is Read']).toUpperCase() !== 'TRUE').length;
    $('notifBadge').textContent = unread;
    $('notifBadge').classList.toggle('hidden', unread === 0);
  }

  async function syncAll(silent = false) {
    try {
      const res = await window.PortalAPI.post({ action: 'all' }, state.user?.['Employee ID'], 'Syncing data from Google Sheet...');
      Object.keys(res.data || {}).forEach((k) => { state.data[k] = res.data[k]; });
      if (res.settings) state.settings = { ...C.DEFAULT_SETTINGS, ...res.settings };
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
      home: ['Home & Dashboard', 'Dynamic demographic infographic overview'],
      employees: ['Employee List', 'Search, filter, customize columns & role-based actions'],
      profile: ['Employee Profile', 'Structured details, photo upload & on-demand history'],
      requests: ['Requests Center', 'New / In Progress / Escalated / Completed / Cancelled'],
      reports: ['Custom Reports & Exports', 'Filtered data, dropdown column selector & blank columns'],
      org: ['Organization Details', 'Departments, Groups, Teams, Roles & Grades'],
      rbac: ['Role Rights Matrix', 'Grouped permissions per Role (Admin-locked by default)'],
      settings: ['Platform Settings', 'Password policy, staff plans & visual branding'],
      audits: ['Login Audits', 'Sign-ins, failed attempts, lockouts & password resets'],
    };
    const [t, s] = titles[state.view] || [state.view, ''];
    $('pageTitle').textContent = t;
    $('pageSub').textContent = s;

    const c = $('viewContainer');
    if (state.view === 'home') return renderHome(c);
    if (state.view === 'employees') return renderEmployees(c);
    if (state.view === 'profile') return renderProfile(c, state.selectedEmpId || state.user?.['Employee ID']);
    if (state.view === 'requests') return renderRequests(c);
    if (state.view === 'reports') return renderReports(c);
    if (state.view === 'org') return renderOrg(c);
    if (state.view === 'rbac') return renderRbac(c);
    if (state.view === 'settings') return renderSettings(c);
    if (state.view === 'audits') return renderAudits(c);
  }

  // --- DYNAMIC DEMOGRAPHIC HOME DASHBOARD ---
  function renderHome(c) {
    const emps = getScopedEmployees();
    const total = emps.length;
    const males = emps.filter((e) => String(e['Gender']).toLowerCase() === 'male').length;
    const females = emps.filter((e) => String(e['Gender']).toLowerCase() === 'female').length;
    const statusMap = {};
    emps.forEach((e) => { const st = e['Employment Status'] || 'Unspecified'; statusMap[st] = (statusMap[st] || 0) + 1; });

    const quickBtns = isAdmin()
      ? `<button class="btn btn-primary" onclick="App.openRecordModal('employees')">+ Onboard Employee</button>
         <button class="btn btn-secondary" onclick="App.switchView('rbac')">Manage Role Rights</button>
         <button class="btn" onclick="App.switchView('reports')">Custom Reports</button>
         <button class="btn" onclick="App.switchView('settings')">Platform Settings</button>`
      : `<button class="btn btn-primary" onclick="App.viewProfile('${esc(state.user?.['Employee ID'])}')">My Profile</button>
         <button class="btn btn-secondary" onclick="App.openRecordModal('requests', null, '${esc(state.user?.['Employee ID'])}')">+ Submit Request</button>
         <button class="btn" onclick="App.switchView('employees')">Employee List</button>`;

    const statusCards = Object.entries(statusMap).map(([st, cnt]) =>
      `<div class="stat-card"><div class="stat-label">${esc(st)}</div><div class="stat-value">${cnt}</div><div class="stat-note">${total ? Math.round((cnt/total)*100) : 0}% of visible staff</div></div>`
    ).join('');

    c.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-label">Total Employees</div><div class="stat-value">${total}</div><div class="stat-note">${males} Male / ${females} Female</div></div>
        ${statusCards}
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h3>Dynamic Infographic</h3>
            <div class="toolbar" style="margin:0;">
              <select id="dashMetricSel" onchange="App.setDashView(this.value, null)">
                <option value="dept_gender" ${state.dashMetric==='dept_gender'?'selected':''}>Department (Male/Female + Staff Plan)</option>
                <option value="gender" ${state.dashMetric==='gender'?'selected':''}>Gender Split</option>
                <option value="status" ${state.dashMetric==='status'?'selected':''}>Employment Status</option>
                <option value="grade" ${state.dashMetric==='grade'?'selected':''}>Grade Distribution</option>
              </select>
              <select id="dashChartSel" onchange="App.setDashView(null, this.value)">
                <option value="stacked" ${state.dashChart==='stacked'?'selected':''}>Stacked Bar</option>
                <option value="donut" ${state.dashChart==='donut'?'selected':''}>Donut</option>
              </select>
            </div>
          </div>
          <div class="card-body">${renderDashChart(emps, males, females, statusMap)}</div>
        </div>

        <div class="card">
          <div class="card-header"><h3>Quick Actions (${isAdmin() ? 'Admin' : 'Role-Scoped'})</h3></div>
          <div class="card-body stack">${quickBtns}</div>
        </div>
      </div>`;
  }

  function setDashView(metric, chart) {
    if (metric) state.dashMetric = metric;
    if (chart) state.dashChart = chart;
    renderView();
  }

  function renderDashChart(emps, males, females, statusMap) {
    if (state.dashMetric === 'dept_gender' && state.dashChart === 'stacked') {
      const depts = state.data.departments || [];
      return `
        <div class="legend">
          <span><span class="legend-dot" style="background:var(--primary)"></span>Male</span>
          <span><span class="legend-dot" style="background:var(--secondary)"></span>Female</span>
          <span><span class="legend-dot" style="background:#18231a"></span>Staff Plan Threshold</span>
        </div>` +
        (depts.length ? depts.map((d) => {
          const dId = d['Department ID'];
          const dEmps = emps.filter((e) => e['Department ID'] === dId);
          const m = dEmps.filter((e) => String(e['Gender']).toLowerCase() === 'male').length;
          const f = dEmps.filter((e) => String(e['Gender']).toLowerCase() === 'female').length;
          const plan = parseInt(state.settings['staff_plan_' + dId] || '0', 10);
          const scaleMax = Math.max(m + f, plan, 10);
          const mPct = Math.round((m / scaleMax) * 100);
          const fPct = Math.round((f / scaleMax) * 100);
          const planPct = plan ? Math.min(100, Math.round((plan / scaleMax) * 100)) : 0;
          return `
            <div class="dept-bar-row">
              <div class="dept-bar-meta">
                <span><strong>${esc(d['Department Name'])}</strong> (${m + f}${plan ? ' / Plan: ' + plan : ''})</span>
                <span>M: ${m} | F: ${f}</span>
              </div>
              <div class="stacked-track">
                ${m ? `<div class="seg-male" style="width:${mPct}%">${m}</div>` : ''}
                ${f ? `<div class="seg-female" style="width:${fPct}%">${f}</div>` : ''}
                ${plan ? `<div class="plan-marker" style="left:${planPct}%" title="Staff Plan: ${plan}"></div>` : ''}
              </div>
            </div>`;
        }).join('') : '<div class="empty-state">No departments defined.</div>');
    }

    if (state.dashMetric === 'gender' || state.dashChart === 'donut') {
      const total = males + females || 1;
      const mDeg = Math.round((males / total) * 360);
      return `
        <div class="donut-wrap">
          <div class="donut" style="background:conic-gradient(var(--primary) 0deg ${mDeg}deg, var(--secondary) ${mDeg}deg 360deg)">
            <div class="donut-hole">${males + females}</div>
          </div>
          <div class="stack">
            <div><span class="legend-dot" style="background:var(--primary)"></span>Male: <strong>${males}</strong> (${Math.round((males/total)*100)}%)</div>
            <div><span class="legend-dot" style="background:var(--secondary)"></span>Female: <strong>${females}</strong> (${Math.round((females/total)*100)}%)</div>
          </div>
        </div>`;
    }

    const map = {};
    if (state.dashMetric === 'status') Object.assign(map, statusMap);
    else emps.forEach((e) => { const g = refName('grades', e['Grade ID']); map[g] = (map[g] || 0) + 1; });
    const entries = Object.entries(map);
    const max = Math.max(...entries.map((x) => x[1]), 1);
    return entries.length ? entries.map(([k, v], i) => `
      <div class="dept-bar-row">
        <div class="dept-bar-meta"><span>${esc(k)}</span><strong>${v}</strong></div>
        <div class="stacked-track"><div class="${i % 2 ? 'seg-female' : 'seg-male'}" style="width:${Math.round((v/max)*100)}%">${v}</div></div>
      </div>`).join('') : '<div class="empty-state">No data available.</div>';
  }

  // --- EMPLOYEE LIST ---
  function renderEmployees(c) {
    const cols = state.visibleEmpCols;
    const rows = getScopedEmployees();
    const canEdit = isAdmin() || canAccess('employees', 'update');
    const body = rows.length ? rows.map((e) => {
      const id = e['Employee ID'];
      const tds = cols.map((col) => {
        if (['Department ID', 'Group ID', 'Team ID', 'Role ID', 'Grade ID'].includes(col)) {
          const map = { 'Department ID': 'departments', 'Group ID': 'groups', 'Team ID': 'teams', 'Role ID': 'roles', 'Grade ID': 'grades' };
          return `<td>${esc(refName(map[col], e[col]))}</td>`;
        }
        if (col === 'Employment Status') return `<td>${badge(e[col])}</td>`;
        return `<td>${esc(e[col] || '—')}</td>`;
      }).join('');
      return `<tr>${tds}<td>
        <button class="btn btn-sm" onclick="App.viewProfile('${esc(id)}')">View Profile</button>
        <div class="menu-wrap">
          <button class="btn btn-sm" onclick="App.toggleMenu('${esc(id)}', event)">&#8943;</button>
          <div class="action-menu" id="menu-${esc(id)}">
            ${canEdit ? `<button onclick="App.openRecordModal('employees', '${esc(id)}')">Update</button>` : ''}
            <button onclick="App.openRecordModal('requests', null, '${esc(id)}')">Request Change</button>
            ${(isAdmin() || canAccess('employees', 'reset')) ? `<button onclick="App.resetPassword('${esc(id)}')">Reset Password</button>` : ''}
            ${canEdit ? `<button class="danger" onclick="App.deactivateEmployee('${esc(id)}')">Deactivate</button>` : ''}
          </div>
        </div>
      </td></tr>`;
    }).join('') : `<tr><td colspan="${cols.length + 1}" class="empty-state">No employees found.</td></tr>`;

    c.innerHTML = `<div class="card"><div class="card-body">
      <div class="toolbar">
        <input class="search-input" id="empSearch" placeholder="Search Employee ID, SAP ID, Name, Phone..." oninput="App.filterEmpTable()" />
        <button class="btn" onclick="App.openColumnChooser()">Columns (${cols.length})</button>
        ${(isAdmin() || canAccess('employees', 'create')) ? `<button class="btn btn-primary" onclick="App.openRecordModal('employees')">+ Add Employee</button>` : ''}
      </div>
      <div class="table-wrap"><table id="empTable"><thead><tr>${cols.map((col) => `<th>${esc(col.replace(' ID', ''))}</th>`).join('')}<th>Actions</th></tr></thead><tbody>${body}</tbody></table></div>
    </div></div>`;
  }

  function filterEmpTable() {
    const q = ($('empSearch')?.value || '').toLowerCase();
    document.querySelectorAll('#empTable tbody tr').forEach((tr) => { tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none'; });
  }

  function toggleMenu(id, ev) {
    ev.stopPropagation();
    document.querySelectorAll('.action-menu.open').forEach((m) => m.classList.remove('open'));
    $('menu-' + id)?.classList.toggle('open');
  }

  function openColumnChooser() {
    $('columnChooserBody').innerHTML = `<div class="check-grid">${C.EMPLOYEE_COLUMNS.map((col) =>
      `<label class="check-pill"><input type="checkbox" value="${esc(col)}" ${state.visibleEmpCols.includes(col) ? 'checked' : ''} /> ${esc(col)}</label>`
    ).join('')}</div>`;
    openModal('columnModal');
  }

  // --- PROFILE PAGE WITH GOOGLE DRIVE PHOTO UPLOAD ---
  function viewProfile(empId) { state.selectedEmpId = empId; switchView('profile'); }

  function renderProfile(c, empId) {
    const emp = (state.data.employees || []).find((e) => String(e['Employee ID']) === String(empId)) || (state.data.employees || [])[0];
    if (!emp) { c.innerHTML = `<div class="card"><div class="card-body empty-state">Employee profile not found.</div></div>`; return; }
    const id = emp['Employee ID'];
    const photo = emp['Photo URL'];
    const avatarHtml = photo ? `<img src="${esc(photo)}" class="avatar" alt="Profile Photo" />` : `<div class="avatar">${esc((emp['First Name'] || 'E')[0])}</div>`;
    const userRec = (state.data.users || []).find((u) => String(u['Employee ID']) === String(id)) || {};
    const kv = (pairs) => `<div class="kv-grid">${pairs.map(([k, v]) => `<div class="kv-item"><span>${esc(k)}</span><strong>${esc(v || '—')}</strong></div>`).join('')}</div>`;

    c.innerHTML = `<div class="card">
      <div class="profile-header">
        ${avatarHtml}
        <div style="flex:1;">
          <h2>${esc(emp['Full Name'] || id)}</h2>
          <div class="muted-note">${esc(id)} • ${esc(refName('roles', emp['Role ID']))} • ${esc(refName('departments', emp['Department ID']))}</div>
          <label class="btn btn-sm" style="margin-top:8px;display:inline-flex;">
            Upload Photo <input type="file" accept="image/*" hidden onchange="App.handlePhotoUpload(event, '${esc(id)}')" />
          </label>
        </div>
        <div class="stack" style="flex-direction:row;gap:8px;">
          <button class="btn btn-secondary" onclick="App.openRecordModal('requests', null, '${esc(id)}')">Request Change</button>
          ${isAdmin() ? `<button class="btn btn-primary" onclick="App.openRecordModal('employees', '${esc(id)}')">Update Profile</button>` : ''}
        </div>
      </div>
      <div class="card-body stack">
        <div><h3>Personal Data</h3>${kv([['First Name', emp['First Name']], ['Father Name', emp['Father Name']], ['Grandfather Name', emp['Grandfather Name']], ['Mother Name', emp['Mother Name']], ['Gender', emp['Gender']], ['Phone', emp['Phone Number']], ['Email', emp['Email Address']]])}</div>
        <div><h3>Employee Data</h3>${kv([['Employee ID', id], ['SAP ID', emp['SAP ID']], ['Department', refName('departments', emp['Department ID'])], ['Group', refName('groups', emp['Group ID'])], ['Team', refName('teams', emp['Team ID'])], ['Role', refName('roles', emp['Role ID'])], ['Grade', refName('grades', emp['Grade ID'])], ['Supervisor', refName('employees', emp['Supervisor ID'])], ['Hired Date', emp['Hired Date']], ['Status', emp['Employment Status']], ['Locker', emp['Locker Number']]])}</div>
        <div><h3>System Data</h3>${kv([['Username', id], ['Platform Role', refName('roles', emp['Role ID'])], ['Account Status', userRec['Account Status'] || 'Active'], ['Last Active', userRec['Last Active At'] || '—'], ['Password Expires', userRec['Password Expires At'] || '—']])}</div>
        ${isAdmin() ? `<div><h3>Other (Restricted)</h3>${kv([['National ID', emp['National ID']], ['Pension Number', emp['Pension Number']], ['Salary', emp['Salary']]])}</div>` : ''}
        <div><h3>On-Demand History</h3>
          <button class="btn btn-sm" onclick="App.showHistory('${esc(id)}')">View Employment History</button>
          <div id="profileHistSlot" style="margin-top:10px;"></div>
        </div>
      </div>
    </div>`;
  }

  function showHistory(empId) {
    const rows = (state.data.history || []).filter((h) => String(h['Employee ID']) === String(empId));
    $('profileHistSlot').innerHTML = rows.length ? `<div class="table-wrap"><table><thead><tr><th>Change Type</th><th>Effective Date</th><th>End Date</th><th>Department</th><th>Role</th><th>Grade</th><th>Reason</th></tr></thead><tbody>${
      rows.map((h) => `<tr><td>${esc(h['Change Type'])}</td><td>${esc(h['Effective Date'])}</td><td>${esc(h['End Date'] || '—')}</td><td>${esc(refName('departments', h['Department ID']))}</td><td>${esc(refName('roles', h['Role ID']))}</td><td>${esc(refName('grades', h['Grade ID']))}</td><td>${esc(h['Reason'] || '—')}</td></tr>`).join('')
    }</tbody></table></div>` : '<div class="muted-note">No history records found.</div>';
  }

  function handlePhotoUpload(ev, empId) {
    const file = ev.target.files[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { toast('Please pick an image under 3MB.', 'error'); return; }
    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = String(reader.result).split(',')[1];
      try {
        const res = await window.PortalAPI.post({
          action: 'uploadProfilePhoto', employeeId: empId, base64Data, mimeType: file.type || 'image/jpeg',
        }, state.user?.['Employee ID'], 'Uploading photo to Google Drive...');
        const emp = (state.data.employees || []).find((e) => String(e['Employee ID']) === String(empId));
        if (emp) emp['Photo URL'] = res.photoUrl;
        toast('Profile photo uploaded!', 'success');
        renderProfile($('viewContainer'), empId);
      } catch (err) {
        toast('Photo upload failed: ' + err.message, 'error');
      }
    };
    reader.readAsDataURL(file);
  }

  // --- CUSTOM REPORT WITH FILTER MENU & DROPDOWN COLUMN PICKER ---
  function getFilteredReportRows() {
    const f = state.reportFilters;
    return getScopedEmployees().filter((e) => {
      if (f.dept && e['Department ID'] !== f.dept) return false;
      if (f.group && e['Group ID'] !== f.group) return false;
      if (f.team && e['Team ID'] !== f.team) return false;
      if (f.role && e['Role ID'] !== f.role) return false;
      if (f.grade && e['Grade ID'] !== f.grade) return false;
      if (f.gender && e['Gender'] !== f.gender) return false;
      if (f.status && e['Employment Status'] !== f.status) return false;
      if (f.search && !JSON.stringify(e).toLowerCase().includes(f.search.toLowerCase())) return false;
      return true;
    });
  }

  function renderReports(c) {
    const f = state.reportFilters;
    const opts = (tbl, val) => `<option value="">All</option>` + (state.data[tbl] || []).map((r) => `<option value="${esc(r[C.TABLES[tbl].pk])}" ${val===r[C.TABLES[tbl].pk]?'selected':''}>${esc(refName(tbl, r[C.TABLES[tbl].pk]))}</option>`).join('');

    c.innerHTML = `<div class="card"><div class="card-header"><h3>Custom Report &amp; Printable Table Builder</h3></div>
      <div class="card-body stack">
        <div class="form-grid">
          <div class="field"><label>Filter: Search</label><input id="rfSearch" value="${esc(f.search)}" placeholder="Name, ID, Phone..." oninput="App.setRepFilter('search', this.value)" /></div>
          <div class="field"><label>Filter: Department</label><select onchange="App.setRepFilter('dept', this.value)">${opts('departments', f.dept)}</select></div>
          <div class="field"><label>Filter: Group</label><select onchange="App.setRepFilter('group', this.value)">${opts('groups', f.group)}</select></div>
          <div class="field"><label>Filter: Team</label><select onchange="App.setRepFilter('team', this.value)">${opts('teams', f.team)}</select></div>
          <div class="field"><label>Filter: Role</label><select onchange="App.setRepFilter('role', this.value)">${opts('roles', f.role)}</select></div>
          <div class="field"><label>Filter: Grade</label><select onchange="App.setRepFilter('grade', this.value)">${opts('grades', f.grade)}</select></div>
          <div class="field"><label>Filter: Gender</label><select onchange="App.setRepFilter('gender', this.value)"><option value="">All</option><option ${f.gender==='Male'?'selected':''}>Male</option><option ${f.gender==='Female'?'selected':''}>Female</option></select></div>
          <div class="field"><label>Filter: Status</label><select onchange="App.setRepFilter('status', this.value)"><option value="">All</option><option ${f.status==='Active'?'selected':''}>Active</option><option ${f.status==='Probation'?'selected':''}>Probation</option><option ${f.status==='On Leave'?'selected':''}>On Leave</option><option ${f.status==='Terminated'?'selected':''}>Terminated</option></select></div>
        </div>

        <div class="form-grid">
          <div class="field"><label>Report Title</label><input id="repTitle" value="${esc(state.reportTitle)}" oninput="state.reportTitle=this.value" /></div>
          <div class="field"><label>Header Text</label><input id="repHeader" value="${esc(state.reportHeader)}" oninput="state.reportHeader=this.value" /></div>
          <div class="field"><label>Footer Text</label><input id="repFooter" value="${esc(state.reportFooter)}" oninput="state.reportFooter=this.value" /></div>
          <div class="field"><label>Custom Blank Columns</label><input id="repBlanks" value="${esc(state.reportBlanks)}" oninput="state.reportBlanks=this.value" /></div>
        </div>

        <div class="toolbar no-print">
          <div class="multiselect-wrap">
            <button type="button" class="btn" onclick="App.toggleRepCols(event)">Select Employee Columns (${state.reportCols.length}) &#9662;</button>
            <div class="multiselect-panel" id="repColsPanel" onclick="event.stopPropagation()">
              ${C.EMPLOYEE_COLUMNS.map((col) => `<label class="multiselect-item"><input type="checkbox" value="${esc(col)}" ${state.reportCols.includes(col)?'checked':''} onchange="App.toggleRepColItem(this)" /> ${esc(col)}</label>`).join('')}
            </div>
          </div>
          <button class="btn btn-primary" onclick="App.buildReportPreview()">Generate Preview (${getFilteredReportRows().length} rows)</button>
          <button class="btn" onclick="App.exportReport('csv')">Export Excel (CSV)</button>
          <button class="btn" onclick="App.exportReport('doc')">Export Word (.doc)</button>
          <button class="btn btn-secondary" onclick="window.print()">Print / PDF</button>
        </div>
        <div id="reportPreviewSlot"></div>
      </div></div>`;
  }

  function setRepFilter(k, v) { state.reportFilters[k] = v; buildReportPreview(); }
  function toggleRepCols(ev) { ev.stopPropagation(); $('repColsPanel')?.classList.toggle('open'); }
  function toggleRepColItem(cb) {
    if (cb.checked) { if (!state.reportCols.includes(cb.value)) state.reportCols.push(cb.value); }
    else { state.reportCols = state.reportCols.filter((x) => x !== cb.value); }
  }

  function buildReportPreview() {
    const rows = getFilteredReportRows();
    const blanks = state.reportBlanks.split(',').map((s) => s.trim()).filter(Boolean);
    const headers = [...state.reportCols, ...blanks];
    $('reportPreviewSlot').innerHTML = `
      <div class="report-preview" id="printableReport">
        <div style="text-align:center;border-bottom:2px solid var(--primary);padding-bottom:8px;margin-bottom:10px;">
          <div style="font-size:12px;color:#555;">${esc(state.reportHeader)}</div>
          <h2>${esc(state.reportTitle)}</h2>
        </div>
        <div class="table-wrap"><table><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${rows.length ? rows.map((row) => `<tr>${state.reportCols.map((k) => `<td>${esc(row[k] || '')}</td>`).join('')}${blanks.map(() => `<td>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headers.length}" class="empty-state">No matching rows.</td></tr>`}</tbody>
        </table></div>
        <div style="margin-top:10px;font-size:12px;color:#555;display:flex;justify-content:space-between;"><span>${esc(state.reportFooter)}</span><span>Rows: ${rows.length}</span></div>
      </div>`;
  }

  function exportReport(fmt) {
    buildReportPreview();
    const rows = getFilteredReportRows();
    const blanks = state.reportBlanks.split(',').map((s) => s.trim()).filter(Boolean);
    const headers = [...state.reportCols, ...blanks];
    if (fmt === 'csv') {
      const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = [headers.map(q).join(','), ...rows.map((r) => [...state.reportCols.map((k) => q(r[k])), ...blanks.map(() => '""')].join(','))].join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' })); a.download = 'custom_report.csv'; a.click();
    } else {
      const html = `<html><head><meta charset="utf-8"><style>body{font-family:"Times New Roman",serif;}table{width:100%;border-collapse:collapse;}th,td{border:1px solid #444;padding:6px;}</style></head><body>${$('printableReport').innerHTML}</body></html>`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'application/msword' })); a.download = 'custom_report.doc'; a.click();
    }
  }

  // --- GROUPED EDITABLE ROLE RIGHTS MATRIX ---
  function renderRbac(c) {
    const perms = state.data.permissions || [];
    const grouped = {};
    perms.forEach((p) => {
      const rId = p['Role ID'] || 'Unassigned';
      if (!grouped[rId]) grouped[rId] = [];
      grouped[rId].push(p);
    });

    const groupsHtml = Object.keys(grouped).length ? Object.entries(grouped).map(([rId, list]) => `
      <div class="role-group">
        <div class="role-group-head">
          <span>${esc(refName('roles', rId))} (${esc(rId)}) — ${list.length} module rule(s)</span>
          <button class="btn btn-sm btn-primary" onclick="App.openRecordModal('permissions', null, '', '${esc(rId)}')">+ Add Rule to Role</button>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Module</th><th>View</th><th>Create</th><th>Update</th><th>Delete</th><th>Approve</th><th>Export</th><th>Reset Pwd</th><th>Scope</th><th>Actions</th></tr></thead>
          <tbody>${list.map((p) => `<tr>
            <td><strong>${esc(p['Module'])}</strong></td>
            <td>${badge(p['Can View'])}</td><td>${badge(p['Can Create'])}</td><td>${badge(p['Can Update'])}</td>
            <td>${badge(p['Can Delete'])}</td><td>${badge(p['Can Approve'])}</td><td>${badge(p['Can Export'])}</td>
            <td>${badge(p['Can Reset Password'])}</td><td>${esc(p['Data Scope'])}</td>
            <td>
              <button class="btn btn-sm" onclick="App.openRecordModal('permissions', '${esc(p['Permission ID'])}')">Edit</button>
              <button class="btn btn-sm btn-danger" onclick="App.deleteRecord('permissions', '${esc(p['Permission ID'])}')">Remove</button>
            </td>
          </tr>`).join('')}</tbody>
        </table></div>
      </div>`).join('') : '<div class="empty-state">No permission rules added yet. Only Admin can edit records by default.</div>';

    c.innerHTML = `<div class="card"><div class="card-header">
      <h3>Role Rights Management (Grouped by Role)</h3>
      <button class="btn btn-primary btn-sm" onclick="App.openRecordModal('permissions')">+ Add Permission</button>
    </div><div class="card-body">${groupsHtml}</div></div>`;
  }

  // --- REQUESTS ---
  function renderRequests(c) {
    const rows = state.data.requests || [];
    c.innerHTML = `<div class="card"><div class="card-header"><h3>Requests Queue</h3><button class="btn btn-primary btn-sm" onclick="App.openRecordModal('requests', null, '${esc(state.user?.['Employee ID'])}')">+ New Request</button></div>
      <div class="table-wrap"><table><thead><tr><th>Request ID</th><th>Employee</th><th>Category</th><th>Reason</th><th>Status</th><th>Handled By</th><th>Mandatory Remark</th><th>Actions</th></tr></thead>
      <tbody>${rows.length ? rows.map((r) => `<tr>
        <td><strong>${esc(r['Request ID'])}</strong></td><td>${esc(refName('employees', r['Employee ID']))}</td>
        <td>${esc(r['Request Category'])}</td><td>${esc(r['Description / Reason'])}</td>
        <td>${badge(r['Status'])}</td><td>${esc(r['Handled By'] || '—')}</td><td>${esc(r['Mandatory Remark'] || '—')}</td>
        <td><button class="btn btn-sm btn-secondary" onclick="App.openReqStatus('${esc(r['Request ID'])}', '${esc(r['Status'])}')">Update Status</button></td>
      </tr>`).join('') : '<tr><td colspan="8" class="empty-state">No requests yet.</td></tr>'}</tbody></table></div></div>`;
  }

  function openReqStatus(id, st) { $('reqStatusId').value = id; $('reqNewStatus').value = st || 'In Progress'; $('reqMandatoryRemark').value = ''; openModal('reqStatusModal'); }

  // --- ORG DETAILS ---
  function renderOrg(c) {
    c.innerHTML = ['departments', 'groups', 'teams', 'roles', 'grades'].map((k) => {
      const t = C.TABLES[k];
      const rows = state.data[k] || [];
      const cols = t.fields.map((f) => f.key);
      return `<div class="card"><div class="card-header"><h3>${t.title} (${rows.length})</h3><button class="btn btn-primary btn-sm" onclick="App.openRecordModal('${k}')">+ Add</button></div>
        <div class="table-wrap"><table><thead><tr>${cols.map((col) => `<th>${esc(col)}</th>`).join('')}<th>Actions</th></tr></thead>
        <tbody>${rows.length ? rows.map((r) => `<tr>${cols.map((col) => `<td>${col === 'Status' ? badge(r[col]) : esc(r[col] || '—')}</td>`).join('')}
          <td><button class="btn btn-sm" onclick="App.openRecordModal('${k}', '${esc(r[t.pk])}')">Edit</button>
          <button class="btn btn-sm btn-danger" onclick="App.deleteRecord('${k}', '${esc(r[t.pk])}')">Delete</button></td></tr>`).join('') : `<tr><td colspan="${cols.length + 1}" class="empty-state">No records.</td></tr>`}</tbody></table></div></div>`;
    }).join('');
  }

  // --- PLATFORM SETTINGS (Includes Staff Plan Threshold per Department) ---
  function renderSettings(c) {
    const s = state.settings;
    const planFields = (state.data.departments || []).map((d) =>
      `<div class="field"><label>${esc(d['Department Name'])} Staff Plan</label><input type="number" name="staff_plan_${esc(d['Department ID'])}" value="${esc(s['staff_plan_' + d['Department ID']] || '')}" placeholder="Target headcount" /></div>`
    ).join('');

    c.innerHTML = `<div class="grid-2">
      <div class="card"><div class="card-header"><h3>Password Policy</h3></div>
        <form class="card-body stack" onsubmit="App.saveSettingsForm(event, 'Password')">
          <div class="field"><label>Default Password</label><input name="default_password" value="${esc(s.default_password)}" /></div>
          <div class="field"><label>Minimum Length</label><input type="number" name="password_min_length" value="${esc(s.password_min_length)}" /></div>
          <div class="field"><label>Max Failed Attempts</label><input type="number" name="max_failed_attempts" value="${esc(s.max_failed_attempts)}" /></div>
          <div class="field"><label>Inactive Expiry (Days)</label><input type="number" name="inactive_expiry_days" value="${esc(s.inactive_expiry_days)}" /></div>
          <button class="btn btn-primary" type="submit">Save Password Policy</button>
        </form></div>
      <div class="card"><div class="card-header"><h3>Visual Branding &amp; Staff Plans</h3></div>
        <form class="card-body stack" onsubmit="App.saveSettingsForm(event, 'Visual')">
          <div class="form-grid">
            <div class="field"><label>Primary (Male)</label><input type="color" name="brand_primary_color" value="${esc(s.brand_primary_color)}" /></div>
            <div class="field"><label>Secondary (Female)</label><input type="color" name="brand_secondary_color" value="${esc(s.brand_secondary_color)}" /></div>
            <div class="field"><label>Font</label><input name="font_family" value="${esc(s.font_family)}" /></div>
            <div class="field"><label>Default Theme</label><select name="default_theme"><option ${s.default_theme==='Light'?'selected':''}>Light</option><option ${s.default_theme==='Dark'?'selected':''}>Dark</option></select></div>
            ${planFields}
          </div>
          <button class="btn btn-primary" type="submit">Save Branding &amp; Staff Plans</button>
        </form></div>
    </div>`;
  }

  async function saveSettingsForm(ev, category) {
    ev.preventDefault();
    const entries = [...new FormData(ev.target).entries()];
    try {
      for (const [k, v] of entries) {
        await window.PortalAPI.post({ action: 'upsertSetting', key: k, category, value: v }, state.user?.['Employee ID'], 'Saving settings...');
        state.settings[k] = v;
      }
      applyBranding(state.settings);
      toast('Settings saved!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  }

  function renderAudits(c) {
    const rows = state.data.loginAudits || [];
    c.innerHTML = `<div class="card"><div class="card-header"><h3>Login Audit Log</h3></div>
      <div class="table-wrap"><table><thead><tr><th>Audit ID</th><th>Timestamp</th><th>Employee ID</th><th>Event</th><th>Attempts</th><th>Handled By</th><th>Remark</th></tr></thead>
      <tbody>${rows.length ? rows.slice().reverse().map((r) => `<tr><td>${esc(r['Audit ID'])}</td><td>${esc(r['Timestamp'])}</td><td><strong>${esc(r['Employee ID'])}</strong></td><td>${badge(r['Event Type'])}</td><td>${esc(r['Attempt Count'])}</td><td>${esc(r['Handled By'] || '—')}</td><td>${esc(r['Remark'] || '—')}</td></tr>`).join('') : '<tr><td colspan="7" class="empty-state">No audit logs yet.</td></tr>'}</tbody></table></div></div>`;
  }

  // --- GENERIC MODAL CRUD ---
  function openRecordModal(tableKey, id = null, presetEmpId = '', presetRoleId = '') {
    const t = C.TABLES[tableKey];
    state.editing = { table: tableKey, id };
    const existing = id
      ? (state.data[tableKey] || []).find((r) => String(r[t.pk]) === String(id)) || {}
      : { 'Employee ID': presetEmpId, 'Role ID': presetRoleId, 'Status': 'Active', 'Employment Status': 'Active', 'Can View': 'TRUE', 'Can Create': 'FALSE', 'Can Update': 'FALSE', 'Can Delete': 'FALSE', 'Can Approve': 'FALSE', 'Can Export': 'FALSE', 'Can Reset Password': 'FALSE', 'Data Scope': 'Own' };
    $('recordModalTitle').textContent = (id ? 'Edit ' : 'Add ') + t.title;
    $('recordFormBody').innerHTML = `<div class="form-grid">${t.fields.map((f) => {
      const val = existing[f.key] ?? '';
      const full = f.full ? 'full' : '';
      const req = f.required ? 'required' : '';
      if (f.ref) {
        const refMeta = C.TABLES[f.ref];
        const opts = (state.data[f.ref] || []).map((r) => `<option value="${esc(r[refMeta.pk])}" ${String(val)===String(r[refMeta.pk])?'selected':''}>${esc(r[refMeta.pk])} — ${esc(refName(f.ref, r[refMeta.pk]))}</option>`).join('');
        return `<div class="field ${full}"><label>${esc(f.label)}</label><select name="${esc(f.key)}" ${req}><option value="">— Select —</option>${opts}</select></div>`;
      }
      if (f.type === 'select') return `<div class="field ${full}"><label>${esc(f.label)}</label><select name="${esc(f.key)}" ${req}><option value="">— Select —</option>${f.options.map((o) => `<option ${String(val)===o?'selected':''}>${esc(o)}</option>`).join('')}</select></div>`;
      if (f.type === 'textarea') return `<div class="field ${full}"><label>${esc(f.label)}</label><textarea name="${esc(f.key)}" rows="2" ${req}>${esc(val)}</textarea></div>`;
      return `<div class="field ${full}"><label>${esc(f.label)}</label><input type="${f.type || 'text'}" name="${esc(f.key)}" value="${esc(val)}" ${req} /></div>`;
    }).join('')}</div>`;
    openModal('recordModal');
  }

  async function deleteRecord(table, id) {
    if (!confirm(`Delete ${id}?`)) return;
    try {
      await window.PortalAPI.post({ action: 'delete', table, id }, state.user?.['Employee ID'], 'Deleting record...');
      await syncAll(true);
      toast('Deleted', 'success');
    } catch (err) { toast(err.message, 'error'); }
  }

  async function resetPassword(empId) {
    if (!confirm(`Reset password for ${empId} to default?`)) return;
    try {
      await window.PortalAPI.post({ action: 'resetPassword', targetEmployeeId: empId, remark: 'Reset via portal' }, state.user?.['Employee ID'], 'Resetting password...');
      await syncAll(true);
      toast(`Password reset for ${empId}`, 'success');
    } catch (err) { toast(err.message, 'error'); }
  }

  async function deactivateEmployee(empId) {
    if (!confirm(`Mark ${empId} as Terminated?`)) return;
    try {
      await window.PortalAPI.post({ action: 'promote', id: empId, updates: { 'Employment Status': 'Terminated', 'Termination Date': C.TODAY }, history: { changeType: 'Termination', effectiveDate: C.TODAY, reason: 'Deactivated via portal' } }, state.user?.['Employee ID'], 'Deactivating employee...');
      await syncAll(true);
      toast(`${empId} deactivated`, 'success');
    } catch (err) { toast(err.message, 'error'); }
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
      const btn = $('loginBtn');
      const errEl = $('loginError');
      errEl.classList.add('hidden');
      btn.disabled = true;
      try {
        const res = await window.PortalAPI.post({
          action: 'login',
          username: $('loginUsername').value.trim(),
          password: $('loginPassword').value,
        }, '', 'Signing in...');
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
      } finally {
        btn.disabled = false;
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
        await window.PortalAPI.post({ action: 'changePassword', employeeId: state.user['Employee ID'], newPassword: p1 }, state.user['Employee ID'], 'Updating password...');
        enterApp(state.user);
        toast('Password updated!', 'success');
      } catch (err) { $('forcePwdError').textContent = err.message; $('forcePwdError').classList.remove('hidden'); }
    });

    $('themeToggleBtn').addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'Dark' ? 'Light' : 'Dark';
      localStorage.setItem('dep_v2_theme', next);
      applyBranding(state.settings, next);
      if (state.user) window.PortalAPI.post({ action: 'saveTheme', employeeId: state.user['Employee ID'], theme: next }, state.user['Employee ID'], 'Saving theme...').catch(() => {});
    });

    $('syncBtn').addEventListener('click', () => syncAll(false));
    $('globalConnectBtn').addEventListener('click', () => { $('connUrlInput').value = window.PortalAPI.getUrl(); openModal('connectModal'); });
    $('saveConnBtn').addEventListener('click', async () => { window.PortalAPI.setUrl($('connUrlInput').value); closeModal('connectModal'); await syncAll(false); });
    $('logoutBtn').addEventListener('click', () => { state.user = null; $('appShell').classList.add('hidden'); $('authScreen').classList.remove('hidden'); });

    $('notifBellBtn').addEventListener('click', () => {
      const items = state.data.notifications || [];
      $('notifBody').innerHTML = items.length ? items.slice().reverse().map((n) => `
        <div class="notif-item ${String(n['Is Read']).toUpperCase() !== 'TRUE' ? 'unread' : ''}">
          <div class="notif-title">${esc(n['Title'])}</div><div>${esc(n['Message'])}</div>
          <div class="notif-meta">${esc(n['Created At'])}</div>
        </div>`).join('') : '<div class="empty-state">No notifications yet.</div>';
      openModal('notifDrawer');
    });

    $('markAllReadBtn').addEventListener('click', () => {
      (state.data.notifications || []).forEach((n) => { n['Is Read'] = 'TRUE'; });
      updateCounts(); closeModal('notifDrawer');
    });

    $('applyColumnsBtn').addEventListener('click', () => {
      const chosen = [...document.querySelectorAll('#columnChooserBody input:checked')].map((el) => el.value);
      if (!chosen.length) return toast('Select at least one column.', 'error');
      state.visibleEmpCols = chosen;
      localStorage.setItem('dep_v2_emp_cols', JSON.stringify(chosen));
      closeModal('columnModal'); renderView();
    });

    $('recordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const { table, id } = state.editing;
      const rec = {};
      new FormData(e.target).forEach((v, k) => { rec[k] = String(v).trim(); });
      if (table === 'employees') rec['Full Name'] = [rec['First Name'], rec['Father Name'], rec['Grandfather Name']].filter(Boolean).join(' ');
      try {
        await window.PortalAPI.post({ action: id ? 'update' : 'create', table, id, record: rec }, state.user?.['Employee ID'], 'Saving record...');
        await syncAll(true);
        closeModal('recordModal');
        toast('Saved!', 'success');
      } catch (err) { toast(err.message, 'error'); }
    });

    $('reqStatusForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const remark = $('reqMandatoryRemark').value.trim();
      if (!remark) return toast('Remark is mandatory!', 'error');
      try {
        await window.PortalAPI.post({
          action: 'updateRequestStatus', id: $('reqStatusId').value, status: $('reqNewStatus').value,
          escalatedTo: $('reqEscalatedTo').value.trim(), remark,
        }, state.user?.['Employee ID'], 'Updating request status...');
        await syncAll(true);
        closeModal('reqStatusModal');
        toast('Request updated!', 'success');
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  window.addEventListener('DOMContentLoaded', init);

  return {
    switchView, openModal, closeModal, openRecordModal, deleteRecord, viewProfile,
    toggleMenu, openColumnChooser, filterEmpTable, showHistory, handlePhotoUpload,
    setDashView, openReqStatus, resetPassword, deactivateEmployee,
    setRepFilter, toggleRepCols, toggleRepColItem, buildReportPreview, exportReport, saveSettingsForm,
  };
})();
