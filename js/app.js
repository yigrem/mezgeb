/* DIGITAL EMPLOYEE PORTAL v2.0 — Application Controller */

window.App = (() => {
  const C = window.PORTAL_CONFIG;
  const $ = (id) => document.getElementById(id);

  const state = {
    isLive: false,
    view: 'home',
    user: null, // { 'Employee ID', 'Full Name', 'Role ID', 'Theme Preference' }
    settings: { ...C.DEFAULT_SETTINGS },
    data: structuredClone(C.PREVIEW_DATA),
    visibleEmpCols: JSON.parse(localStorage.getItem('dep_v2_emp_cols') || 'null') || [...C.DEFAULT_VISIBLE_EMP_COLS],
    editing: null, // { table, id }
    openMenuId: null,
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

  function applyBranding(settings, theme) {
    const root = document.documentElement;
    root.style.setProperty('--primary', settings.brand_primary_color || '#68BF70');
    root.style.setProperty('--secondary', settings.brand_secondary_color || '#FAA24B');
    root.style.setProperty('--tertiary', settings.brand_tertiary_color || '#FFFFFF');
    if (settings.font_family) {
      root.style.setProperty('--font-family', `"${settings.font_family}", Times, serif`);
    }
    const activeTheme = theme || localStorage.getItem('dep_v2_theme') || settings.default_theme || 'Light';
    root.setAttribute('data-theme', activeTheme);
    $('themeToggleBtn').textContent = `Theme: ${activeTheme}`;
  }

  function refName(table, id) {
    if (!id) return '—';
    const meta = C.TABLES[table];
    const row = (state.data[table] || []).find((r) => String(r[meta?.pk]) === String(id));
    if (!row) return id;
    return row['Full Name'] || row['Department Name'] || row['Group Name'] ||
      row['Team Name'] || row['Role Name'] || row['Grade Name'] || id;
  }

  function badge(val) {
    const s = String(val || '—');
    const l = s.toLowerCase();
    if (['active', 'approved', 'present', 'completed', 'login success', 'yes'].includes(l)) return `<span class="badge badge-green">${esc(s)}</span>`;
    if (['new', 'in progress', 'pending', 'escalated', 'probation', 'on leave', 'late', 'account locked'].includes(l)) return `<span class="badge badge-orange">${esc(s)}</span>`;
    if (['inactive', 'terminated', 'resigned', 'cancelled', 'rejected', 'absent', 'locked', 'expired', 'login failed'].includes(l)) return `<span class="badge badge-red">${esc(s)}</span>`;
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
    ['employees', 'requests', 'overtime', 'shift', 'attendance', 'performance', 'transport', 'disciplinary'].forEach((k) => {
      const el = $('count-' + k);
      if (el) el.textContent = (state.data[k] || []).length;
    });
    const unread = (state.data.notifications || []).filter((n) => String(n['Is Read']).toUpperCase() !== 'TRUE').length;
    $('notifBadge').textContent = unread;
    $('notifBadge').classList.toggle('hidden', unread === 0);
  }

  async function syncAll(silent = false) {
    if (!window.PortalAPI.getUrl()) {
      state.isLive = false;
      $('sidebarModeLabel').textContent = 'Preview Mode';
      updateCounts(); renderView();
      return;
    }
    try {
      const res = await window.PortalAPI.post({ action: 'all' }, state.user?.['Employee ID']);
      Object.keys(res.data || {}).forEach((k) => { state.data[k] = res.data[k]; });
      if (res.settings) state.settings = { ...C.DEFAULT_SETTINGS, ...res.settings };
      state.isLive = true;
      $('sidebarModeLabel').textContent = 'Connected (Live Sheet)';
      applyBranding(state.settings);
      updateCounts(); renderView();
      if (!silent) toast('Synced with Google Sheet', 'success');
    } catch (err) {
      toast('Sync failed: ' + err.message, 'error');
    }
  }

  function enterApp(userObj) {
    state.user = userObj;
    $('authScreen').classList.add('hidden');
    $('forcePwdScreen').classList.add('hidden');
    $('appShell').classList.remove('hidden');
    applyBranding(state.settings, userObj['Theme Preference']);
    updateCounts();
    renderView();
  }

  function switchView(view) {
    state.view = view;
    $('sidebar').classList.remove('open');
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    renderView();
  }

  function renderView() {
    updateCounts();
    const titles = {
      home: ['Home & Dashboard', 'Infographic workforce overview'],
      employees: ['Employee List', 'Search, filter, customize columns & role-based actions'],
      profile: ['Employee Profile', 'Structured details, on-demand history & change requests'],
      requests: ['Requests Center', 'New / In Progress / Escalated / Completed / Cancelled'],
      reports: ['Custom Reports & Exports', 'Filtered data, custom blank columns & PDF/Word/Excel export'],
      org: ['Organization Details', 'Departments, Groups, Teams, Roles & Grades'],
      rbac: ['Role Rights Matrix', 'Manage module permissions & data scope per Role'],
      settings: ['Platform Settings', 'Password policy & visual branding tokens'],
      audits: ['Login Audits', 'Sign-in history, failed attempts, locks & resets'],
    };
    const [t, s] = titles[state.view] || [C.TABLES[state.view]?.title || state.view, 'Operational module'];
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
    return renderGenericTable(c, state.view);
  }

  // --- HOME DASHBOARD ---
  function renderHome(c) {
    const emps = state.data.employees || [];
    const active = emps.filter((e) => e['Employment Status'] === 'Active').length;
    const openReqs = (state.data.requests || []).filter((r) => !['Completed', 'Cancelled'].includes(r['Status'])).length;
    const deptBars = (state.data.departments || []).map((d) => {
      const cnt = emps.filter((e) => e['Department ID'] === d['Department ID']).length;
      const pct = emps.length ? Math.round((cnt / emps.length) * 100) : 0;
      return `<div class="bar-row"><div class="bar-meta"><span>${esc(d['Department Name'])}</span><strong>${cnt}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div></div>`;
    }).join('') || '<div class="empty-state">No departments yet.</div>';

    c.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-label">Total Employees</div><div class="stat-value">${emps.length}</div><div class="stat-note">${active} active</div></div>
        <div class="stat-card accent"><div class="stat-label">Open Requests</div><div class="stat-value">${openReqs}</div><div class="stat-note">${(state.data.requests || []).length} total</div></div>
        <div class="stat-card"><div class="stat-label">Departments / Groups</div><div class="stat-value">${(state.data.departments || []).length} / ${(state.data.groups || []).length}</div><div class="stat-note">${(state.data.teams || []).length} teams</div></div>
        <div class="stat-card accent"><div class="stat-label">Overtime Entries</div><div class="stat-value">${(state.data.overtime || []).length}</div><div class="stat-note">${(state.data.shift || []).length} shift allowance records</div></div>
        <div class="stat-card"><div class="stat-label">Login Events</div><div class="stat-value">${(state.data.loginAudits || []).length}</div><div class="stat-note">Tracked in Login_Audit_Log</div></div>
      </div>
      <div class="grid-2">
        <div class="card"><div class="card-header"><h3>Headcount by Department</h3><button class="btn btn-sm" onclick="App.switchView('org')">Manage Org</button></div><div class="card-body">${deptBars}</div></div>
        <div class="card"><div class="card-header"><h3>Quick Actions</h3></div><div class="card-body stack">
          <button class="btn btn-primary" onclick="App.openRecordModal('employees')">+ Onboard New Employee</button>
          <button class="btn btn-secondary" onclick="App.openRecordModal('requests')">+ Submit Request</button>
          <button class="btn" onclick="App.switchView('reports')">Open Custom Report Builder</button>
          <button class="btn" onclick="App.switchView('settings')">Configure Password Policy &amp; Branding</button>
        </div></div>
      </div>`;
  }

  // --- EMPLOYEE LIST (Column Chooser + ... Menu) ---
  function renderEmployees(c) {
    const cols = state.visibleEmpCols;
    const rows = state.data.employees || [];
    const tableRows = rows.length ? rows.map((e) => {
      const id = e['Employee ID'];
      const tds = cols.map((col) => {
        if (col === 'Department ID') return `<td>${esc(refName('departments', e[col]))}</td>`;
        if (col === 'Group ID') return `<td>${esc(refName('groups', e[col]))}</td>`;
        if (col === 'Team ID') return `<td>${esc(refName('teams', e[col]))}</td>`;
        if (col === 'Role ID') return `<td>${esc(refName('roles', e[col]))}</td>`;
        if (col === 'Grade ID') return `<td>${esc(refName('grades', e[col]))}</td>`;
        if (col === 'Employment Status') return `<td>${badge(e[col])}</td>`;
        return `<td>${esc(e[col] || '—')}</td>`;
      }).join('');
      return `<tr>${tds}<td>
        <button class="btn btn-sm" onclick="App.viewProfile('${esc(id)}')">View Profile</button>
        <div class="menu-wrap">
          <button class="btn btn-sm" onclick="App.toggleMenu('${esc(id)}', event)">&#8943;</button>
          <div class="action-menu" id="menu-${esc(id)}">
            <button onclick="App.openRecordModal('employees', '${esc(id)}')">Update</button>
            <button onclick="App.openRecordModal('requests', null, '${esc(id)}')">Request Change</button>
            <button onclick="App.resetPassword('${esc(id)}')">Reset Password</button>
            <button class="danger" onclick="App.deactivateEmployee('${esc(id)}')">Deactivate</button>
          </div>
        </div>
      </td></tr>`;
    }).join('') : `<tr><td colspan="${cols.length + 1}" class="empty-state">No employees found. Click <strong>+ Add Employee</strong> to create one.</td></tr>`;

    c.innerHTML = `
      <div class="card">
        <div class="card-body">
          <div class="toolbar">
            <input class="search-input" id="empSearch" placeholder="Search Employee ID, SAP ID, Name, Phone..." oninput="App.filterEmpTable()" />
            <button class="btn" onclick="App.openColumnChooser()">Columns (${cols.length})</button>
            <button class="btn btn-primary" onclick="App.openRecordModal('employees')">+ Add Employee</button>
          </div>
          <div class="table-wrap"><table id="empTable"><thead><tr>${cols.map((col) => `<th>${esc(col.replace(' ID', ''))}</th>`).join('')}<th>Actions</th></tr></thead><tbody>${tableRows}</tbody></table></div>
        </div>
      </div>`;
  }

  function filterEmpTable() {
    const q = ($('empSearch')?.value || '').toLowerCase();
    document.querySelectorAll('#empTable tbody tr').forEach((tr) => {
      tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  }

  function toggleMenu(id, ev) {
    ev.stopPropagation();
    document.querySelectorAll('.action-menu.open').forEach((m) => m.classList.remove('open'));
    $('menu-' + id)?.classList.toggle('open');
  }

  function openColumnChooser() {
    $('columnChooserBody').innerHTML = `<div class="check-grid">${
      C.EMPLOYEE_COLUMNS.map((col) => `<label class="check-pill"><input type="checkbox" value="${esc(col)}" ${state.visibleEmpCols.includes(col) ? 'checked' : ''} /> ${esc(col)}</label>`).join('')
    }</div>`;
    openModal('columnModal');
  }

  // --- STRUCTURED PROFILE PAGE ---
  function viewProfile(empId) {
    state.selectedEmpId = empId;
    switchView('profile');
  }

  function renderProfile(c, empId) {
    const emp = (state.data.employees || []).find((e) => String(e['Employee ID']) === String(empId)) || (state.data.employees || [])[0];
    if (!emp) {
      c.innerHTML = `<div class="card"><div class="card-body empty-state">No employee selected or created yet. <button class="btn btn-primary" onclick="App.openRecordModal('employees')">+ Add Employee</button></div></div>`;
      return;
    }
    const id = emp['Employee ID'];
    const userRec = (state.data.users || []).find((u) => String(u['Employee ID']) === String(id)) || {};
    const kv = (pairs) => `<div class="kv-grid">${pairs.map(([k, v]) => `<div class="kv-item"><span>${esc(k)}</span><strong>${esc(v || '—')}</strong></div>`).join('')}</div>`;
    const histCount = (state.data.history || []).filter((h) => h['Employee ID'] === id).length;

    c.innerHTML = `
      <div class="card">
        <div class="profile-header">
          <div class="avatar">${esc((emp['First Name'] || 'E')[0])}</div>
          <div style="flex:1;">
            <h2>${esc(emp['Full Name'] || id)}</h2>
            <div class="muted-note">${esc(id)} • ${esc(refName('roles', emp['Role ID']))} • ${esc(refName('departments', emp['Department ID']))}</div>
          </div>
          <div class="stack" style="flex-direction:row;gap:8px;">
            <button class="btn btn-secondary" onclick="App.openRecordModal('requests', null, '${esc(id)}')">Request Data Change</button>
            <button class="btn btn-primary" onclick="App.openRecordModal('employees', '${esc(id)}')">Update Profile</button>
          </div>
        </div>
        <div class="card-body stack">
          <div><h3>Personal Data</h3>${kv([['First Name', emp['First Name']], ['Father Name', emp['Father Name']], ['Grandfather Name', emp['Grandfather Name']], ['Mother Name', emp['Mother Name']], ['Gender', emp['Gender']], ['Phone', emp['Phone Number']], ['Email', emp['Email Address']]])}</div>
          <div><h3>Employee Data</h3>${kv([['Employee ID', id], ['SAP ID', emp['SAP ID']], ['Department', refName('departments', emp['Department ID'])], ['Group', refName('groups', emp['Group ID'])], ['Team', refName('teams', emp['Team ID'])], ['Role', refName('roles', emp['Role ID'])], ['Grade', refName('grades', emp['Grade ID'])], ['Supervisor', refName('employees', emp['Supervisor ID'])], ['Hired Date', emp['Hired Date']], ['Status', emp['Employment Status']], ['Locker', emp['Locker Number']]])}</div>
          <div><h3>System Data</h3>${kv([['Username', id], ['Platform Role', refName('roles', emp['Role ID'])], ['Account Status', userRec['Account Status'] || 'Active'], ['Last Active', userRec['Last Active At'] || '—'], ['Password Expires', userRec['Password Expires At'] || '—'], ['Theme Preference', userRec['Theme Preference'] || state.settings.default_theme]])}</div>
          <div><h3>Other (Restricted HR Fields)</h3>${kv([['National ID', emp['National ID']], ['Pension Number', emp['Pension Number']], ['Salary', emp['Salary']]])}</div>
          <div><h3>On-Demand History</h3>
            <div class="toolbar">
              <button class="btn btn-sm" onclick="App.showHistoryDetail('${esc(id)}', 'history')">View Employment History (${histCount})</button>
              <button class="btn btn-sm" onclick="App.showHistoryDetail('${esc(id)}', 'overtime')">View Overtime</button>
              <button class="btn btn-sm" onclick="App.showHistoryDetail('${esc(id)}', 'attendance')">View Attendance</button>
              <button class="btn btn-sm" onclick="App.showHistoryDetail('${esc(id)}', 'performance')">View Performance</button>
              <button class="btn btn-sm" onclick="App.showHistoryDetail('${esc(id)}', 'disciplinary')">View Disciplinary</button>
            </div>
            <div id="profileHistorySlot"></div>
          </div>
        </div>
      </div>`;
  }

  function showHistoryDetail(empId, key) {
    const rows = (state.data[key] || []).filter((r) => String(r['Employee ID']) === String(empId));
    const slot = $('profileHistorySlot');
    if (!rows.length) { slot.innerHTML = `<div class="muted-note">No ${esc(key)} records for ${esc(empId)}.</div>`; return; }
    const cols = Object.keys(rows[0]).slice(0, 8);
    slot.innerHTML = `<div class="table-wrap"><table><thead><tr>${cols.map((k) => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${
      rows.map((r) => `<tr>${cols.map((k) => `<td>${esc(r[k] || '—')}</td>`).join('')}</tr>`).join('')
    }</tbody></table></div>`;
  }

  // --- REQUESTS CENTER (Mandatory Remark Lifecycle) ---
  function renderRequests(c) {
    const rows = state.data.requests || [];
    c.innerHTML = `
      <div class="card">
        <div class="card-header"><h3>Requests Queue</h3><button class="btn btn-primary btn-sm" onclick="App.openRecordModal('requests')">+ New Request</button></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Request ID</th><th>Employee</th><th>Category</th><th>Reason</th><th>Status</th><th>Handled By</th><th>Mandatory Remark</th><th>Actions</th></tr></thead>
          <tbody>${rows.length ? rows.map((r) => `<tr>
            <td><strong>${esc(r['Request ID'])}</strong></td>
            <td>${esc(refName('employees', r['Employee ID']))}</td>
            <td>${esc(r['Request Category'] || '—')}</td>
            <td>${esc(r['Description / Reason'] || '—')}</td>
            <td>${badge(r['Status'])}</td>
            <td>${esc(r['Handled By'] || '—')}</td>
            <td>${esc(r['Mandatory Remark'] || '—')}</td>
            <td><button class="btn btn-sm btn-secondary" onclick="App.openReqStatus('${esc(r['Request ID'])}', '${esc(r['Status'])}')">Update Status</button></td>
          </tr>`).join('') : '<tr><td colspan="8" class="empty-state">No requests submitted yet.</td></tr>'}</tbody>
        </table></div>
      </div>`;
  }

  function openReqStatus(reqId, currentStatus) {
    $('reqStatusId').value = reqId;
    $('reqNewStatus').value = currentStatus || 'In Progress';
    $('reqMandatoryRemark').value = '';
    openModal('reqStatusModal');
  }

  // --- CUSTOM REPORT BUILDER ---
  function renderReports(c) {
    c.innerHTML = `
      <div class="card">
        <div class="card-header"><h3>Custom Report &amp; Printable Table Builder</h3></div>
        <div class="card-body stack">
          <div class="form-grid">
            <div class="field"><label>Report Title</label><input id="repTitle" value="Department Employee Roster" /></div>
            <div class="field"><label>Header Text</label><input id="repHeader" value="Digital Employee Portal — Confidential" /></div>
            <div class="field"><label>Footer Text</label><input id="repFooter" value="Generated on ${C.TODAY}" /></div>
            <div class="field"><label>Custom Blank Columns (comma-separated)</label><input id="repBlankCols" placeholder="e.g., Signature, Checked By, Remark" value="Signature, Remark" /></div>
          </div>
          <div>
            <strong>Select Employee Columns:</strong>
            <div class="check-grid" id="repColsGrid" style="margin-top:8px;">
              ${C.EMPLOYEE_COLUMNS.map((col) => `<label class="check-pill"><input type="checkbox" value="${esc(col)}" ${C.DEFAULT_VISIBLE_EMP_COLS.includes(col) ? 'checked' : ''} /> ${esc(col)}</label>`).join('')}
            </div>
          </div>
          <div class="toolbar no-print">
            <button class="btn btn-primary" onclick="App.buildReportPreview()">Generate Preview</button>
            <button class="btn" onclick="App.exportReport('csv')">Export Excel (CSV)</button>
            <button class="btn" onclick="App.exportReport('doc')">Export Word (.doc)</button>
            <button class="btn btn-secondary" onclick="window.print()">Print / Save PDF</button>
          </div>
          <div id="reportPreviewSlot"></div>
        </div>
      </div>`;
  }

  function getReportConfig() {
    const selected = [...document.querySelectorAll('#repColsGrid input:checked')].map((el) => el.value);
    const blanks = ($('repBlankCols')?.value || '').split(',').map((s) => s.trim()).filter(Boolean);
    return {
      title: $('repTitle')?.value || 'Report',
      header: $('repHeader')?.value || '',
      footer: $('repFooter')?.value || '',
      cols: selected,
      blanks,
      headers: [...selected, ...blanks],
      rows: state.data.employees || [],
    };
  }

  function buildReportPreview() {
    const r = getReportConfig();
    $('reportPreviewSlot').innerHTML = `
      <div class="report-preview" id="printableReport">
        <div style="text-align:center;border-bottom:2px solid #68BF70;padding-bottom:8px;margin-bottom:10px;">
          <div style="font-size:12px;color:#555;">${esc(r.header)}</div>
          <h2>${esc(r.title)}</h2>
        </div>
        <div class="table-wrap"><table>
          <thead><tr>${r.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${r.rows.length ? r.rows.map((row) => `<tr>${r.cols.map((k) => `<td>${esc(row[k] || '')}</td>`).join('')}${r.blanks.map(() => `<td>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${r.headers.length}" class="empty-state">No employee rows loaded yet (headers &amp; blank columns ready).</td></tr>`}</tbody>
        </table></div>
        <div style="margin-top:12px;font-size:12px;color:#555;display:flex;justify-content:space-between;"><span>${esc(r.footer)}</span><span>Total Rows: ${r.rows.length}</span></div>
      </div>`;
  }

  function exportReport(format) {
    buildReportPreview();
    const r = getReportConfig();
    if (format === 'csv') {
      const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = [r.headers.map(q).join(','), ...r.rows.map((row) => [...r.cols.map((k) => q(row[k])), ...r.blanks.map(() => '""')].join(','))].join('\n');
      downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'custom_report.csv');
    } else if (format === 'doc') {
      const html = `<html><head><meta charset="utf-8"><style>body{font-family:"Times New Roman",serif;}table{width:100%;border-collapse:collapse;}th,td{border:1px solid #444;padding:6px;}</style></head><body>${$('printableReport').innerHTML}</body></html>`;
      downloadBlob(new Blob([html], { type: 'application/msword' }), 'custom_report.doc');
    }
  }

  function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  }

  // --- ORG DETAILS ---
  function renderOrg(c) {
    c.innerHTML = ['departments', 'groups', 'teams', 'roles', 'grades'].map((k) => {
      const t = C.TABLES[k];
      const rows = state.data[k] || [];
      const cols = t.fields.map((f) => f.key);
      return `<div class="card"><div class="card-header"><h3>${t.title} (${rows.length})</h3><button class="btn btn-primary btn-sm" onclick="App.openRecordModal('${k}')">+ Add</button></div>
        <div class="table-wrap"><table><thead><tr>${cols.map((col) => `<th>${esc(col)}</th>`).join('')}<th>Actions</th></tr></thead>
        <tbody>${rows.length ? rows.map((r) => `<tr>${cols.map((col) => `<td>${col === 'Status' ? badge(r[col]) : esc(r[col] || '—')}</td>`).join('')}
          <td><button class="btn btn-sm" onclick="App.openRecordModal('${k}', '${esc(r[t.pk])}')">Edit</button></td></tr>`).join('') : `<tr><td colspan="${cols.length + 1}" class="empty-state">No records yet.</td></tr>`}</tbody></table></div></div>`;
    }).join('');
  }

  // --- ROLE RIGHTS MATRIX ---
  function renderRbac(c) {
    const rows = state.data.permissions || [];
    c.innerHTML = `<div class="card"><div class="card-header"><h3>Role Rights Management (Dynamic RBAC)</h3><span class="badge badge-green">Supports existing + upcoming roles</span></div>
      <div class="card-body"><p class="muted-note" style="margin-bottom:10px;">Permissions map <code>Roles</code> to modules and data scopes (<code>Own</code> / <code>Team</code> / <code>Group</code> / <code>Department</code> / <code>All</code>).</p>
      <div class="table-wrap"><table><thead><tr><th>Role ID</th><th>Module</th><th>View</th><th>Create</th><th>Update</th><th>Delete</th><th>Approve</th><th>Reset Pwd</th><th>Data Scope</th></tr></thead>
      <tbody>${rows.length ? rows.map((p) => `<tr><td>${esc(p['Role ID'])}</td><td>${esc(p['Module'])}</td><td>${esc(p['Can View'])}</td><td>${esc(p['Can Create'])}</td><td>${esc(p['Can Update'])}</td><td>${esc(p['Can Delete'])}</td><td>${esc(p['Can Approve'])}</td><td>${esc(p['Can Reset Password'])}</td><td>${esc(p['Data Scope'])}</td></tr>`).join('') : '<tr><td colspan="9" class="empty-state">Add roles in Organization Details to populate permissions, or edit the Role_Permissions tab directly.</td></tr>'}</tbody></table></div></div></div>`;
  }

  // --- PLATFORM SETTINGS ---
  function renderSettings(c) {
    const s = state.settings;
    c.innerHTML = `
      <div class="grid-2">
        <div class="card"><div class="card-header"><h3>Password Policy</h3></div>
          <form class="card-body stack" onsubmit="App.saveSettingsForm(event, 'password')">
            <div class="field"><label>Default Password</label><input name="default_password" value="${esc(s.default_password)}" /></div>
            <div class="field"><label>Minimum Length</label><input type="number" name="password_min_length" value="${esc(s.password_min_length)}" /></div>
            <div class="field"><label>Max Failed Attempts (Lockout)</label><input type="number" name="max_failed_attempts" value="${esc(s.max_failed_attempts)}" /></div>
            <div class="field"><label>Inactive Account Expiry (Days)</label><input type="number" name="inactive_expiry_days" value="${esc(s.inactive_expiry_days)}" /></div>
            <button class="btn btn-primary" type="submit">Save Password Policy</button>
          </form>
        </div>
        <div class="card"><div class="card-header"><h3>Visual Branding</h3></div>
          <form class="card-body stack" onsubmit="App.saveSettingsForm(event, 'visual')">
            <div class="field"><label>Primary Color</label><input type="color" name="brand_primary_color" value="${esc(s.brand_primary_color)}" /></div>
            <div class="field"><label>Secondary Color</label><input type="color" name="brand_secondary_color" value="${esc(s.brand_secondary_color)}" /></div>
            <div class="field"><label>Tertiary Color</label><input type="color" name="brand_tertiary_color" value="${esc(s.brand_tertiary_color)}" /></div>
            <div class="field"><label>Font Family</label><input name="font_family" value="${esc(s.font_family)}" /></div>
            <div class="field"><label>Default Theme (New Users)</label><select name="default_theme"><option ${s.default_theme === 'Light' ? 'selected' : ''}>Light</option><option ${s.default_theme === 'Dark' ? 'selected' : ''}>Dark</option></select></div>
            <button class="btn btn-primary" type="submit">Apply &amp; Save Branding</button>
          </form>
        </div>
      </div>`;
  }

  async function saveSettingsForm(ev) {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    for (const [k, v] of fd.entries()) {
      state.settings[k] = v;
      if (state.isLive) await window.PortalAPI.post({ action: 'update', table: 'settings', id: k, record: { 'Setting Value': v } }, state.user?.['Employee ID']);
    }
    applyBranding(state.settings);
    toast('Settings saved & applied', 'success');
  }

  // --- LOGIN AUDITS ---
  function renderAudits(c) {
    const rows = state.data.loginAudits || [];
    c.innerHTML = `<div class="card"><div class="card-header"><h3>Login Audit Log</h3></div>
      <div class="table-wrap"><table><thead><tr><th>Audit ID</th><th>Timestamp</th><th>Employee ID</th><th>Event Type</th><th>Attempts</th><th>Handled By</th><th>Remark</th></tr></thead>
      <tbody>${rows.length ? rows.slice().reverse().map((r) => `<tr><td>${esc(r['Audit ID'])}</td><td>${esc(r['Timestamp'])}</td><td><strong>${esc(r['Employee ID'])}</strong></td><td>${badge(r['Event Type'])}</td><td>${esc(r['Attempt Count'])}</td><td>${esc(r['Handled By'] || '—')}</td><td>${esc(r['Remark'] || '—')}</td></tr>`).join('') : '<tr><td colspan="7" class="empty-state">No login audit entries yet.</td></tr>'}</tbody></table></div></div>`;
  }

  // --- GENERIC OPERATIONAL TABLE ---
  function renderGenericTable(c, key) {
    const t = C.TABLES[key];
    const rows = state.data[key] || [];
    const cols = t.fields.map((f) => f.key);
    c.innerHTML = `<div class="card"><div class="card-header"><h3>${t.title} (${rows.length})</h3><button class="btn btn-primary btn-sm" onclick="App.openRecordModal('${key}')">+ Add ${t.title}</button></div>
      <div class="table-wrap"><table><thead><tr><th>${t.pk}</th>${cols.map((col) => `<th>${esc(col)}</th>`).join('')}<th>Actions</th></tr></thead>
      <tbody>${rows.length ? rows.map((r) => `<tr><td><strong>${esc(r[t.pk])}</strong></td>${cols.map((col) => `<td>${col === 'Status' ? badge(r[col]) : esc(r[col] || '—')}</td>`).join('')}
        <td><button class="btn btn-sm" onclick="App.openRecordModal('${key}', '${esc(r[t.pk])}')">Edit</button></td></tr>`).join('') : `<tr><td colspan="${cols.length + 2}" class="empty-state">No ${t.title} records yet.</td></tr>`}</tbody></table></div></div>`;
  }

  // --- MODALS & CRUD ---
  function openRecordModal(tableKey, id = null, presetEmpId = '') {
    const t = C.TABLES[tableKey];
    state.editing = { table: tableKey, id };
    const existing = id ? (state.data[tableKey] || []).find((r) => String(r[t.pk]) === String(id)) || {} : { 'Employee ID': presetEmpId, 'Status': 'Active', 'Employment Status': 'Active' };
    $('recordModalTitle').textContent = (id ? 'Edit ' : 'Add ') + t.title;
    $('recordFormBody').innerHTML = `<div class="form-grid">${t.fields.map((f) => {
      const val = existing[f.key] ?? '';
      const full = f.full ? 'full' : '';
      const req = f.required ? 'required' : '';
      if (f.ref) {
        const refMeta = C.TABLES[f.ref];
        const opts = (state.data[f.ref] || []).map((r) => `<option value="${esc(r[refMeta.pk])}" ${String(val) === String(r[refMeta.pk]) ? 'selected' : ''}>${esc(r[refMeta.pk])} — ${esc(refName(f.ref, r[refMeta.pk]))}</option>`).join('');
        return `<div class="field ${full}"><label>${esc(f.label)}</label><select name="${esc(f.key)}" ${req}><option value="">— Select —</option>${opts}</select></div>`;
      }
      if (f.type === 'select') {
        return `<div class="field ${full}"><label>${esc(f.label)}</label><select name="${esc(f.key)}" ${req}><option value="">— Select —</option>${f.options.map((o) => `<option ${String(val) === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
      }
      if (f.type === 'textarea') {
        return `<div class="field ${full}"><label>${esc(f.label)}</label><textarea name="${esc(f.key)}" rows="2" ${req}>${esc(val)}</textarea></div>`;
      }
      return `<div class="field ${full}"><label>${esc(f.label)}</label><input type="${f.type || 'text'}" name="${esc(f.key)}" value="${esc(val)}" ${req} /></div>`;
    }).join('')}</div>`;
    openModal('recordModal');
  }

  async function resetPassword(empId) {
    if (!confirm(`Reset password for ${empId} to default (${state.settings.default_password})?`)) return;
    try {
      if (state.isLive) {
        await window.PortalAPI.post({ action: 'resetPassword', targetEmployeeId: empId, remark: 'Reset from Employee List' }, state.user?.['Employee ID']);
        await syncAll(true);
      } else {
        state.data.loginAudits.push({ 'Audit ID': 'LOG-NEW', 'Timestamp': C.TODAY, 'Employee ID': empId, 'Event Type': 'Password Reset', 'Handled By': state.user?.['Employee ID'], 'Remark': 'Preview reset' });
      }
      toast(`Password reset for ${empId}`, 'success');
    } catch (err) { toast(err.message, 'error'); }
  }

  async function deactivateEmployee(empId) {
    if (!confirm(`Mark ${empId} as Terminated/Inactive?`)) return;
    try {
      if (state.isLive) {
        await window.PortalAPI.post({ action: 'promote', id: empId, updates: { 'Employment Status': 'Terminated', 'Termination Date': C.TODAY }, history: { changeType: 'Termination', effectiveDate: C.TODAY, reason: 'Deactivated via portal' } }, state.user?.['Employee ID']);
        await syncAll(true);
      } else {
        const emp = (state.data.employees || []).find((e) => e['Employee ID'] === empId);
        if (emp) { emp['Employment Status'] = 'Terminated'; emp['Termination Date'] = C.TODAY; }
        renderView();
      }
      toast(`${empId} deactivated`, 'success');
    } catch (err) { toast(err.message, 'error'); }
  }

  // --- EVENT WIRING ---
  function init() {
    applyBranding(state.settings);
    document.addEventListener('click', () => document.querySelectorAll('.action-menu.open').forEach((m) => m.classList.remove('open')));
    document.querySelectorAll('.nav-btn').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.view)));
    $('menuToggle').addEventListener('click', () => $('sidebar').classList.toggle('open'));

    $('enterPreviewBtn').addEventListener('click', () => {
      enterApp({ 'Employee ID': 'EMP-0001', 'Full Name': 'HR Admin (Preview)', 'Theme Preference': state.settings.default_theme });
    });

    $('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = $('loginUsername').value.trim();
      const password = $('loginPassword').value;
      const errEl = $('loginError');
      errEl.classList.add('hidden');
      if (!window.PortalAPI.getUrl()) {
        errEl.textContent = 'No Apps Script URL set yet. Click "Enter Preview Mode" or configure URL after entering.';
        errEl.classList.remove('hidden'); return;
      }
      try {
        const res = await window.PortalAPI.post({ action: 'login', username, password });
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
      const errEl = $('forcePwdError');
      errEl.classList.add('hidden');
      if (p1 !== p2) { errEl.textContent = 'Passwords do not match.'; errEl.classList.remove('hidden'); return; }
      try {
        await window.PortalAPI.post({ action: 'changePassword', employeeId: state.user['Employee ID'], newPassword: p1 });
        enterApp(state.user);
        toast('Password updated!', 'success');
      } catch (err) { errEl.textContent = err.message; errEl.classList.remove('hidden'); }
    });

    $('themeToggleBtn').addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'Dark' ? 'Light' : 'Dark';
      localStorage.setItem('dep_v2_theme', next);
      applyBranding(state.settings, next);
      if (state.isLive && state.user) window.PortalAPI.post({ action: 'saveTheme', employeeId: state.user['Employee ID'], theme: next }).catch(() => {});
    });

    $('syncBtn').addEventListener('click', () => syncAll(false));
    $('globalConnectBtn').addEventListener('click', () => { $('connUrlInput').value = window.PortalAPI.getUrl(); openModal('connectModal'); });
    $('saveConnBtn').addEventListener('click', async () => { window.PortalAPI.setUrl($('connUrlInput').value); closeModal('connectModal'); await syncAll(false); });
    $('disconnectBtn').addEventListener('click', () => { window.PortalAPI.setUrl(''); state.isLive = false; $('sidebarModeLabel').textContent = 'Preview Mode'; closeModal('connectModal'); });
    $('logoutBtn').addEventListener('click', () => { state.user = null; $('appShell').classList.add('hidden'); $('authScreen').classList.remove('hidden'); });

    $('notifBellBtn').addEventListener('click', () => {
      const items = state.data.notifications || [];
      $('notifBody').innerHTML = items.length ? items.slice().reverse().map((n) => `
        <div class="notif-item ${String(n['Is Read']).toUpperCase() !== 'TRUE' ? 'unread' : ''}">
          <div class="notif-title">${esc(n['Title'])}</div>
          <div>${esc(n['Message'])}</div>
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
      if (!chosen.length) { toast('Select at least one column.', 'error'); return; }
      state.visibleEmpCols = chosen;
      localStorage.setItem('dep_v2_emp_cols', JSON.stringify(chosen));
      closeModal('columnModal'); renderView();
    });

    $('recordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const { table, id } = state.editing;
      const t = C.TABLES[table];
      const rec = {};
      new FormData(e.target).forEach((v, k) => { rec[k] = String(v).trim(); });
      if (table === 'employees') rec['Full Name'] = [rec['First Name'], rec['Father Name'], rec['Grandfather Name']].filter(Boolean).join(' ');
      try {
        if (state.isLive) {
          await window.PortalAPI.post({ action: id ? 'update' : 'create', table, id, record: rec }, state.user?.['Employee ID']);
          await syncAll(true);
        } else {
          if (id) {
            const idx = state.data[table].findIndex((r) => String(r[t.pk]) === String(id));
            if (idx > -1) state.data[table][idx] = { ...state.data[table][idx], ...rec };
          } else {
            if (!rec[t.pk]) rec[t.pk] = table.slice(0, 3).toUpperCase() + '-' + String(state.data[table].length + 1).padStart(4, '0');
            if (table === 'requests') rec['Status'] = 'New';
            state.data[table].push(rec);
          }
        }
        closeModal('recordModal'); renderView(); toast('Saved!', 'success');
      } catch (err) { toast(err.message, 'error'); }
    });

    $('reqStatusForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = $('reqStatusId').value;
      const status = $('reqNewStatus').value;
      const escalatedTo = $('reqEscalatedTo').value.trim();
      const remark = $('reqMandatoryRemark').value.trim();
      if (!remark) { toast('Remark is mandatory!', 'error'); return; }
      try {
        if (state.isLive) {
          await window.PortalAPI.post({ action: 'updateRequestStatus', id, status, escalatedTo, remark }, state.user?.['Employee ID']);
          await syncAll(true);
        } else {
          const r = (state.data.requests || []).find((x) => x['Request ID'] === id);
          if (r) { r['Status'] = status; r['Handled By'] = state.user?.['Employee ID']; r['Mandatory Remark'] = remark; r['Escalated To'] = escalatedTo; }
          state.data.notifications.push({ 'Notification ID': 'NTF-LOCAL', 'Title': `Request ${status}`, 'Message': `${id}: ${remark}`, 'Is Read': 'FALSE', 'Created At': C.TODAY });
        }
        closeModal('reqStatusModal'); renderView(); toast(`Request marked ${status}`, 'success');
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  window.addEventListener('DOMContentLoaded', init);

  return {
    switchView, openModal, closeModal, openRecordModal, viewProfile,
    toggleMenu, openColumnChooser, filterEmpTable, showHistoryDetail,
    openReqStatus, resetPassword, deactivateEmployee, buildReportPreview,
    exportReport, saveSettingsForm,
  };
})();

