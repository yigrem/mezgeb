/* DIGITAL EMPLOYEE PORTAL v3.0 — Employee List (Filters, Pagination, Batch Update, Pick Header list) & Profile */

window.EmployeesView = {
  getFiltered(ctx) {
    const f = ctx.state.empFilters;
    return ctx.getScopedEmployees().filter((e) => {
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
  },

  renderList(container, ctx) {
    const U = window.PortalUtils;
    const f = ctx.state.empFilters;
    const canEdit = ctx.isAdmin() || ctx.canAccess('employees', 'update');
    const cols = ctx.state.visibleEmpCols.filter((col) => ctx.isAdmin() || !['National ID', 'Pension Number', 'Salary'].includes(col));

    const filtered = this.getFiltered(ctx);
    const pg = ctx.getPagination('employees');
    const meta = U.paginate(filtered, pg.page, pg.pageSize);
    const selected = ctx.state.selectedEmpIds;

    const opts = (table, pk, nameField, sel) => (ctx.state.data[table] || []).map((r) =>
      `<option value="${U.esc(r[pk])}" ${sel === r[pk] ? 'selected' : ''}>${U.esc(r[nameField] || r[pk])}</option>`
    ).join('');

    const allPageSelected = meta.rows.length > 0 && meta.rows.every((r) => selected.has(String(r['Employee ID'])));

    const batchBarHtml = (canEdit && selected.size > 0) ? `
      <div class="batch-bar no-print">
        <strong>${selected.size} selected</strong>
        <select id="batchDept"><option value="">Dept (skip)</option>${opts('departments', 'Department ID', 'Department Name', '')}</select>
        <select id="batchGroup"><option value="">Group (skip)</option>${opts('groups', 'Group ID', 'Group Name', '')}</select>
        <select id="batchTeam"><option value="">Team (skip)</option>${opts('teams', 'Team ID', 'Team Name', '')}</select>
        <select id="batchRole"><option value="">Role (skip)</option>${opts('roles', 'Role ID', 'Role Name', '')}</select>
        <select id="batchGrade"><option value="">Grade (skip)</option>${opts('grades', 'Grade ID', 'Grade Name', '')}</select>
        <select id="batchSup"><option value="">Supervisor (skip)</option>${opts('employees', 'Employee ID', 'Full Name', '')}</select>
        <select id="batchStatus">
          <option value="">Status (skip)</option>
          <option value="Active">Activate (Active)</option>
          <option value="On Leave">On Leave</option>
          <option value="Suspended">Suspended</option>
          <option value="Terminated">Deactivate (Terminated)</option>
        </select>
        <button class="btn btn-primary btn-sm" onclick="App.applyBatchUpdate()">Apply Batch Update</button>
        <button class="btn btn-sm" onclick="App.clearEmpSelection()">Clear</button>
      </div>` : '';

    const rowsHtml = meta.rows.length ? meta.rows.map((e) => {
      const id = String(e['Employee ID'] || '');
      const checked = selected.has(id) ? 'checked' : '';
      return `<tr>
        ${canEdit ? `<td><input type="checkbox" ${checked} onchange="App.toggleEmpSelect('${U.esc(id)}', this.checked)" /></td>` : ''}
        ${cols.map((col) => {
          let val = e[col] || '';
          if (col === 'Department ID') val = ctx.refName('departments', val);
          else if (col === 'Group ID') val = ctx.refName('groups', val);
          else if (col === 'Team ID') val = ctx.refName('teams', val);
          else if (col === 'Role ID') val = ctx.refName('roles', val);
          else if (col === 'Grade ID') val = ctx.refName('grades', val);
          else if (col === 'Supervisor ID') val = ctx.refName('employees', val);
          else if (col === 'Employment Status') return `<td>${U.badge(val)}</td>`;
          return `<td>${U.esc(val || '—')}</td>`;
        }).join('')}
        <td>
          <div style="display:flex;gap:4px;align-items:center;">
            <button class="btn btn-sm btn-primary" onclick="App.openProfile('${U.esc(id)}')">View Profile</button>
            <div class="action-menu-wrap">
              <button class="btn btn-sm" onclick="App.toggleMenu(event, 'menu-${U.esc(id)}')">&hellip;</button>
              <div class="action-menu" id="menu-${U.esc(id)}">
                <button onclick="App.openProfile('${U.esc(id)}')">View Full Profile</button>
                ${canEdit ? `<button onclick="App.openRecordModal('employees', '${U.esc(id)}')">Update Employee</button>` : ''}
                ${(ctx.isAdmin() || ctx.canAccess('employees', 'reset')) ? `<button onclick="App.resetPassword('${U.esc(id)}')">Reset Password</button>` : ''}
                ${ctx.isAdmin() ? `<button class="danger" onclick="App.deactivateEmployee('${U.esc(id)}')">Deactivate</button>` : ''}
              </div>
            </div>
          </div>
        </td>
      </tr>`;
    }).join('') : `<tr><td colspan="${cols.length + 2}" class="empty-state">No matching employees found.</td></tr>`;

    container.innerHTML = `<div class="card">
      <div class="card-header">
        <h3>Employees (${meta.total})</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-sm" onclick="App.openColumnChooser()">Pick Header list</button>
          ${ctx.isAdmin() ? `<button class="btn btn-primary btn-sm" onclick="App.openRecordModal('employees')">+ Add Employee</button>` : ''}
        </div>
      </div>

      <div class="filter-bar no-print">
        <div class="field"><label>Search</label><input value="${U.esc(f.search)}" placeholder="Name, ID, SAP, phone..." oninput="App.setEmpFilter('search', this.value)" /></div>
        <div class="field"><label>Department</label><select onchange="App.setEmpFilter('dept', this.value)"><option value="">All</option>${opts('departments', 'Department ID', 'Department Name', f.dept)}</select></div>
        <div class="field"><label>Group</label><select onchange="App.setEmpFilter('group', this.value)"><option value="">All</option>${opts('groups', 'Group ID', 'Group Name', f.group)}</select></div>
        <div class="field"><label>Team</label><select onchange="App.setEmpFilter('team', this.value)"><option value="">All</option>${opts('teams', 'Team ID', 'Team Name', f.team)}</select></div>
        <div class="field"><label>Role</label><select onchange="App.setEmpFilter('role', this.value)"><option value="">All</option>${opts('roles', 'Role ID', 'Role Name', f.role)}</select></div>
        <div class="field"><label>Grade</label><select onchange="App.setEmpFilter('grade', this.value)"><option value="">All</option>${opts('grades', 'Grade ID', 'Grade Name', f.grade)}</select></div>
        <div class="field"><label>Gender</label><select onchange="App.setEmpFilter('gender', this.value)"><option value="">All</option><option ${f.gender === 'Male' ? 'selected' : ''}>Male</option><option ${f.gender === 'Female' ? 'selected' : ''}>Female</option></select></div>
        <div class="field"><label>Status</label><select onchange="App.setEmpFilter('status', this.value)"><option value="">All</option><option ${f.status === 'Active' ? 'selected' : ''}>Active</option><option ${f.status === 'Probation' ? 'selected' : ''}>Probation</option><option ${f.status === 'On Leave' ? 'selected' : ''}>On Leave</option><option ${f.status === 'Terminated' ? 'selected' : ''}>Terminated</option></select></div>
        <button class="btn btn-sm" onclick="App.resetEmpFilters()">Clear Filters</button>
      </div>

      ${batchBarHtml}

      <div class="table-wrap">
        <table>
          <thead><tr>
            ${canEdit ? `<th><input type="checkbox" ${allPageSelected ? 'checked' : ''} onchange="App.toggleEmpSelectPage(this.checked)" /></th>` : ''}
            ${cols.map((col) => `<th>${U.esc(col.replace(' ID', ''))}</th>`).join('')}
            <th>Actions</th>
          </tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>

      ${U.renderPagination(meta, 'employees')}
    </div>`;
  },

  renderProfile(container, ctx, targetId) {
    const U = window.PortalUtils;
    const id = targetId || ctx.state.user?.['Employee ID'];
    const emp = (ctx.state.data.employees || []).find((e) => String(e['Employee ID']).toUpperCase() === String(id || '').toUpperCase());
    if (!emp) { container.innerHTML = `<div class="card"><div class="empty-state">Employee profile not found in your scope.</div></div>`; return; }

    const rawPhoto = emp['Photo URL'] || '';
    const photo = U.formatPhotoUrl(rawPhoto);
    const initial = U.esc((emp['First Name'] || 'E')[0]);
    const avatarHtml = photo
      ? `<img src="${U.esc(photo)}" class="avatar" alt="Profile Photo" onerror="this.outerHTML='<div class=\\'avatar\\'>${initial}</div>'" />`
      : `<div class="avatar">${initial}</div>`;

    const kv = (pairs) => `<div class="kv-grid">${pairs.map(([l, v]) => `<div class="kv"><label>${U.esc(l)}</label><span>${U.esc(v || '—')}</span></div>`).join('')}</div>`;
    const canUpload = ctx.isAdmin() || String(emp['Employee ID']).toUpperCase() === String(ctx.state.user?.['Employee ID']).toUpperCase();

    container.innerHTML = `<div class="card">
      <div class="card-header">
        <div class="profile-hero">
          ${avatarHtml}
          <div>
            <h3>${U.esc(emp['Full Name'] || emp['Employee ID'])}</h3>
            <div class="muted-note">${U.esc(ctx.refName('roles', emp['Role ID']))} &bull; ${U.esc(ctx.refName('departments', emp['Department ID']))} &bull; ${U.badge(emp['Employment Status'])}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${canUpload ? `<label class="btn btn-sm btn-primary" style="cursor:pointer;">
            Upload Photo <input type="file" accept="image/*" hidden onchange="App.handlePhotoUpload(event, '${U.esc(emp['Employee ID'])}')" />
          </label>` : ''}
          <button class="btn btn-sm btn-secondary" onclick="App.openRecordModal('requests', null, '${U.esc(emp['Employee ID'])}')">Request Update</button>
          ${ctx.isAdmin() ? `<button class="btn btn-sm" onclick="App.openRecordModal('employees', '${U.esc(emp['Employee ID'])}')">Edit Record</button>` : ''}
        </div>
      </div>
      <div class="card-body stack">
        <div><h3>Personal Data</h3>${kv([['First Name', emp['First Name']], ['Father Name', emp['Father Name']], ['Grandfather Name', emp['Grandfather Name']], ['Mother Name', emp['Mother Name']], ['Gender', emp['Gender']], ['Phone', emp['Phone Number']], ['Email', emp['Email Address']]])}</div>
        <div><h3>Employee Data</h3>${kv([['Employee ID', emp['Employee ID']], ['SAP ID', emp['SAP ID']], ['Department', ctx.refName('departments', emp['Department ID'])], ['Group', ctx.refName('groups', emp['Group ID'])], ['Team', ctx.refName('teams', emp['Team ID'])], ['Role', ctx.refName('roles', emp['Role ID'])], ['Grade', ctx.refName('grades', emp['Grade ID'])], ['Supervisor', ctx.refName('employees', emp['Supervisor ID'])], ['Hired Date', emp['Hired Date']], ['Locker', emp['Locker Number']]])}</div>
        ${ctx.isAdmin() ? `<div><h3>Other (Restricted — Admin Only)</h3>${kv([['National ID', emp['National ID']], ['Pension Number', emp['Pension Number']], ['Salary', emp['Salary']]])}</div>` : ''}
        <div><h3>On-Demand History</h3>
          <button class="btn btn-sm" onclick="App.showHistory('${U.esc(emp['Employee ID'])}')">View Employment History</button>
          <div id="profileHistSlot" style="margin-top:10px;"></div>
        </div>
      </div>
    </div>`;
  },
};
