/* DIGITAL EMPLOYEE PORTAL v3.0 — Admin Views: Org Details, RBAC, Settings (Common Fonts) & Login Audits */

window.AdminView = {
  renderRbac(container, ctx) {
    const U = window.PortalUtils;
    const perms = ctx.state.data.permissions || [];
    const grouped = {};
    perms.forEach((p) => {
      const rId = p['Role ID'] || 'Unassigned';
      if (!grouped[rId]) grouped[rId] = [];
      grouped[rId].push(p);
    });

    const groupsHtml = Object.keys(grouped).length ? Object.entries(grouped).map(([rId, list]) => `
      <div class="role-group">
        <div class="role-group-head">
          <span>${U.esc(ctx.refName('roles', rId))} (${U.esc(rId)}) — ${list.length} module rule(s)</span>
          <button class="btn btn-sm btn-primary" onclick="App.openRecordModal('permissions', null, '', '${U.esc(rId)}')">+ Add Rule to Role</button>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Module</th><th>View</th><th>Create</th><th>Update</th><th>Delete</th><th>Approve</th><th>Export</th><th>Reset Pwd</th><th>Scope</th><th>Actions</th></tr></thead>
          <tbody>${list.map((p) => `<tr>
            <td><strong>${U.esc(p['Module'])}</strong></td>
            <td>${U.badge(p['Can View'])}</td><td>${U.badge(p['Can Create'])}</td><td>${U.badge(p['Can Update'])}</td>
            <td>${U.badge(p['Can Delete'])}</td><td>${U.badge(p['Can Approve'])}</td><td>${U.badge(p['Can Export'])}</td>
            <td>${U.badge(p['Can Reset Password'])}</td><td>${U.esc(p['Data Scope'])}</td>
            <td>
              <button class="btn btn-sm" onclick="App.openRecordModal('permissions', '${U.esc(p['Permission ID'])}')">Edit</button>
              <button class="btn btn-sm btn-danger" onclick="App.deleteRecord('permissions', '${U.esc(p['Permission ID'])}')">Remove</button>
            </td>
          </tr>`).join('')}</tbody>
        </table></div>
      </div>`).join('') : '<div class="empty-state">No permission rules added yet. Only Admin can edit core records by default.</div>';

    container.innerHTML = `<div class="card"><div class="card-header">
      <h3>Role Rights Management (Grouped by Role)</h3>
      <button class="btn btn-primary btn-sm" onclick="App.openRecordModal('permissions')">+ Add Permission</button>
    </div><div class="card-body">${groupsHtml}</div></div>`;
  },

  renderOrg(container, ctx) {
    const U = window.PortalUtils;
    container.innerHTML = ['departments', 'groups', 'teams', 'roles', 'grades'].map((k) => {
      const t = window.PORTAL_CONFIG.TABLES[k];
      const rows = ctx.state.data[k] || [];
      const pg = ctx.getPagination('org_' + k);
      const meta = U.paginate(rows, pg.page, pg.pageSize);
      const cols = t.fields.map((f) => f.key);
      return `<div class="card">
        <div class="card-header"><h3>${t.title} (${meta.total})</h3><button class="btn btn-primary btn-sm" onclick="App.openRecordModal('${k}')">+ Add</button></div>
        <div class="table-wrap"><table>
          <thead><tr>${cols.map((col) => `<th>${U.esc(col)}</th>`).join('')}<th>Actions</th></tr></thead>
          <tbody>${meta.rows.length ? meta.rows.map((r) => `<tr>${cols.map((col) => `<td>${col === 'Status' ? U.badge(r[col]) : U.esc(r[col] || '—')}</td>`).join('')}
            <td><button class="btn btn-sm" onclick="App.openRecordModal('${k}', '${U.esc(r[t.pk])}')">Edit</button>
            <button class="btn btn-sm btn-danger" onclick="App.deleteRecord('${k}', '${U.esc(r[t.pk])}')">Delete</button></td></tr>`).join('') : `<tr><td colspan="${cols.length + 1}" class="empty-state">No records.</td></tr>`}</tbody>
        </table></div>
        ${U.renderPagination(meta, 'org_' + k)}
      </div>`;
    }).join('');
  },

  renderSettings(container, ctx) {
    const U = window.PortalUtils;
    const s = ctx.state.settings;
    const fonts = window.PORTAL_CONFIG.COMMON_FONTS;
    const fontOpts = (sel) => fonts.map((f) => `<option value="${U.esc(f)}" ${sel === f ? 'selected' : ''}>${U.esc(f)}</option>`).join('');

    const planFields = (ctx.state.data.departments || []).map((d) =>
      `<div class="field"><label>${U.esc(d['Department Name'])} Staff Plan</label><input type="number" name="staff_plan_${U.esc(d['Department ID'])}" value="${U.esc(s['staff_plan_' + d['Department ID']] || '')}" placeholder="Target headcount" /></div>`
    ).join('');

    container.innerHTML = `<div class="grid-2">
      <div class="card"><div class="card-header"><h3>Password Policy</h3></div>
        <form class="card-body stack" onsubmit="App.saveSettingsForm(event, 'Password')">
          <div class="field"><label>Default Password</label><input name="default_password" value="${U.esc(s.default_password)}" /></div>
          <div class="field"><label>Minimum Length</label><input type="number" name="password_min_length" value="${U.esc(s.password_min_length)}" /></div>
          <div class="field"><label>Max Failed Attempts</label><input type="number" name="max_failed_attempts" value="${U.esc(s.max_failed_attempts)}" /></div>
          <div class="field"><label>Inactive Expiry (Days)</label><input type="number" name="inactive_expiry_days" value="${U.esc(s.inactive_expiry_days)}" /></div>
          <button class="btn btn-primary" type="submit">Save Password Policy</button>
        </form></div>

      <div class="card"><div class="card-header"><h3>Visual Branding, Common Fonts &amp; Staff Plans</h3></div>
        <form class="card-body stack" onsubmit="App.saveSettingsForm(event, 'Visual')">
          <div class="form-grid">
            <div class="field"><label>Primary Color (Male)</label><input type="color" name="brand_primary_color" value="${U.esc(s.brand_primary_color)}" /></div>
            <div class="field"><label>Secondary Color (Female)</label><input type="color" name="brand_secondary_color" value="${U.esc(s.brand_secondary_color)}" /></div>
            <div class="field"><label>Dashboard / UI Font (Sans-serif recommended)</label><select name="font_family">${fontOpts(s.font_family || 'Segoe UI')}</select></div>
            <div class="field"><label>Export / Print Font</label><select name="export_font_family">${fontOpts(s.export_font_family || 'Times New Roman')}</select></div>
            <div class="field"><label>Default Theme</label><select name="default_theme"><option ${s.default_theme === 'Light' ? 'selected' : ''}>Light</option><option ${s.default_theme === 'Dark' ? 'selected' : ''}>Dark</option></select></div>
            ${planFields}
          </div>
          <button class="btn btn-primary" type="submit">Save Branding &amp; Staff Plans</button>
        </form></div>
    </div>`;
  },

  renderAudits(container, ctx) {
    const U = window.PortalUtils;
    const f = ctx.state.auditFilters;
    const today = window.PORTAL_CONFIG.TODAY;
    const all = (ctx.state.data.loginAudits || []).slice().reverse();

    const filtered = all.filter((a) => {
      const ts = String(a['Timestamp'] || '');
      const datePart = ts.slice(0, 10);
      if (f.todayOnly && datePart !== today) return false;
      if (!f.todayOnly && f.date && datePart !== f.date) return false;
      if (f.eventType && a['Event Type'] !== f.eventType) return false;
      if (f.search && !JSON.stringify(a).toLowerCase().includes(f.search.toLowerCase())) return false;
      return true;
    });

    const pg = ctx.getPagination('audits');
    const meta = U.paginate(filtered, pg.page, pg.pageSize);

    container.innerHTML = `<div class="card">
      <div class="card-header">
        <div>
          <h3>Login Audit Log (${meta.total})</h3>
          <div class="muted-note">${f.todayOnly ? `Showing today only (${today})` : 'Showing filtered dates'} &bull; Includes date &amp; time</div>
        </div>
        <button class="btn btn-sm" onclick="App.toggleAuditToday()">${f.todayOnly ? 'Show All Dates' : 'Today Only'}</button>
      </div>

      <div class="filter-bar no-print">
        <div class="field"><label>Search</label><input value="${U.esc(f.search)}" placeholder="Employee ID, remark, device..." oninput="App.setAuditFilter('search', this.value)" /></div>
        <div class="field"><label>Event Type</label><select onchange="App.setAuditFilter('eventType', this.value)">
          <option value="">All</option>
          <option ${f.eventType === 'Login Success' ? 'selected' : ''}>Login Success</option>
          <option ${f.eventType === 'Login Failed' ? 'selected' : ''}>Login Failed</option>
          <option ${f.eventType === 'Account Locked' ? 'selected' : ''}>Account Locked</option>
          <option ${f.eventType === 'Password Changed' ? 'selected' : ''}>Password Changed</option>
          <option ${f.eventType === 'Password Reset' ? 'selected' : ''}>Password Reset</option>
        </select></div>
        ${!f.todayOnly ? `<div class="field"><label>Date</label><input type="date" value="${U.esc(f.date)}" onchange="App.setAuditFilter('date', this.value)" /></div>` : ''}
        <button class="btn btn-sm" onclick="App.resetAuditFilters()">Reset</button>
      </div>

      <div class="table-wrap">
        <table>
          <thead><tr><th>Date &amp; Time</th><th>Employee ID</th><th>Event</th><th>Attempts</th><th>Handled By</th><th>Device / Browser</th><th>Remark</th></tr></thead>
          <tbody>
            ${meta.rows.length ? meta.rows.map((a) => `<tr>
              <td><strong>${U.esc(a['Timestamp'] || '—')}</strong></td>
              <td>${U.esc(a['Employee ID'])}</td>
              <td>${U.badge(a['Event Type'])}</td>
              <td>${U.esc(a['Attempt Count'])}</td>
              <td>${U.esc(a['Handled By'] || '—')}</td>
              <td>${U.esc(String(a['Device / Browser Info'] || '').slice(0, 40))}</td>
              <td>${U.esc(a['Remark'] || '—')}</td>
            </tr>`).join('') : '<tr><td colspan="7" class="empty-state">No login events match your filter.</td></tr>'}
          </tbody>
        </table>
      </div>

      ${U.renderPagination(meta, 'audits')}
    </div>`;
  },
};
