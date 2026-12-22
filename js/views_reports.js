/* DIGITAL EMPLOYEE PORTAL v3.0 — Custom Reports (Fixed Custom Headers, Filters, Pagination, Print/Word/Excel) */

window.ReportsView = {
  getFiltered(ctx) {
    const f = ctx.state.reportFilters;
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

  getCustomHeaders(ctx) {
    return (ctx.state.reportCustomHeaders || '').split(',').map((s) => s.trim()).filter(Boolean);
  },

  getDisplayValue(ctx, e, col) {
    if (col === 'Department ID') return ctx.refName('departments', e[col]);
    if (col === 'Group ID') return ctx.refName('groups', e[col]);
    if (col === 'Team ID') return ctx.refName('teams', e[col]);
    if (col === 'Role ID') return ctx.refName('roles', e[col]);
    if (col === 'Grade ID') return ctx.refName('grades', e[col]);
    if (col === 'Supervisor ID') return ctx.refName('employees', e[col]);
    return e[col] || '';
  },

  render(container, ctx) {
    const U = window.PortalUtils;
    const f = ctx.state.reportFilters;
    const cols = ctx.state.reportCols.filter((col) => ctx.isAdmin() || !['National ID', 'Pension Number', 'Salary'].includes(col));
    const customHeaders = this.getCustomHeaders(ctx);
    const filtered = this.getFiltered(ctx);
    const pg = ctx.getPagination('reports');
    const meta = U.paginate(filtered, pg.page, pg.pageSize);

    const opts = (table, pk, nameField, sel) => (ctx.state.data[table] || []).map((r) =>
      `<option value="${U.esc(r[pk])}" ${sel === r[pk] ? 'selected' : ''}>${U.esc(r[nameField] || r[pk])}</option>`
    ).join('');

    const allCols = window.PORTAL_CONFIG.EMPLOYEE_COLUMNS.filter((col) => ctx.isAdmin() || !['National ID', 'Pension Number', 'Salary'].includes(col));
    const exportFont = ctx.state.settings.export_font_family || 'Times New Roman';

    container.innerHTML = `<div class="card">
      <div class="card-header no-print">
        <h3>Custom Report Builder</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-sm" onclick="ReportsView.exportCSV(App._ctx)">Export Excel (.csv)</button>
          <button class="btn btn-sm btn-secondary" onclick="ReportsView.exportWord(App._ctx)">Export Word (.doc)</button>
          <button class="btn btn-sm btn-primary" onclick="ReportsView.printReport(App._ctx)">Print / PDF</button>
        </div>
      </div>

      <div class="filter-bar no-print">
        <div class="field"><label>Search</label><input value="${U.esc(f.search)}" placeholder="Search..." oninput="App.setReportFilter('search', this.value)" /></div>
        <div class="field"><label>Department</label><select onchange="App.setReportFilter('dept', this.value)"><option value="">All</option>${opts('departments', 'Department ID', 'Department Name', f.dept)}</select></div>
        <div class="field"><label>Group</label><select onchange="App.setReportFilter('group', this.value)"><option value="">All</option>${opts('groups', 'Group ID', 'Group Name', f.group)}</select></div>
        <div class="field"><label>Team</label><select onchange="App.setReportFilter('team', this.value)"><option value="">All</option>${opts('teams', 'Team ID', 'Team Name', f.team)}</select></div>
        <div class="field"><label>Role</label><select onchange="App.setReportFilter('role', this.value)"><option value="">All</option>${opts('roles', 'Role ID', 'Role Name', f.role)}</select></div>
        <div class="field"><label>Grade</label><select onchange="App.setReportFilter('grade', this.value)"><option value="">All</option>${opts('grades', 'Grade ID', 'Grade Name', f.grade)}</select></div>
        <div class="field"><label>Gender</label><select onchange="App.setReportFilter('gender', this.value)"><option value="">All</option><option ${f.gender === 'Male' ? 'selected' : ''}>Male</option><option ${f.gender === 'Female' ? 'selected' : ''}>Female</option></select></div>
        <div class="field"><label>Status</label><select onchange="App.setReportFilter('status', this.value)"><option value="">All</option><option ${f.status === 'Active' ? 'selected' : ''}>Active</option><option ${f.status === 'Terminated' ? 'selected' : ''}>Terminated</option></select></div>
      </div>

      <div class="card-body no-print">
        <div class="form-grid">
          <div class="field">
            <label>Select Employee Columns (Dropdown)</label>
            <div class="multiselect-wrap">
              <button type="button" class="multiselect-btn" onclick="event.stopPropagation(); document.getElementById('reportColPanel').classList.toggle('open')">
                ${cols.length} column(s) selected &#9662;
              </button>
              <div class="multiselect-panel" id="reportColPanel" onclick="event.stopPropagation()">
                ${allCols.map((cName) => `<label class="check-item"><input type="checkbox" ${cols.includes(cName) ? 'checked' : ''} onchange="App.toggleReportCol('${U.esc(cName)}', this.checked)" /> ${U.esc(cName)}</label>`).join('')}
              </div>
            </div>
          </div>
          <div class="field">
            <label>Custom Blank Column Headers (comma-separated)</label>
            <input value="${U.esc(ctx.state.reportCustomHeaders)}" placeholder="e.g., Signature, Shift, Remark" onchange="App.setReportMeta('reportCustomHeaders', this.value)" />
          </div>
          <div class="field"><label>Report Title</label><input value="${U.esc(ctx.state.reportTitle)}" onchange="App.setReportMeta('reportTitle', this.value)" /></div>
          <div class="field"><label>Header Subtitle</label><input value="${U.esc(ctx.state.reportHeader)}" onchange="App.setReportMeta('reportHeader', this.value)" /></div>
          <div class="field full"><label>Footer Text</label><input value="${U.esc(ctx.state.reportFooter)}" onchange="App.setReportMeta('reportFooter', this.value)" /></div>
        </div>
      </div>

      <div class="card-body" style="font-family:'${U.esc(exportFont)}', serif;">
        <div style="text-align:center;margin-bottom:12px;">
          <h3>${U.esc(ctx.state.reportTitle)}</h3>
          <div class="muted-note">${U.esc(ctx.state.reportHeader)}</div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr>
              ${cols.map((cName) => `<th>${U.esc(cName.replace(' ID', ''))}</th>`).join('')}
              ${customHeaders.map((h) => `<th>${U.esc(h)}</th>`).join('')}
            </tr></thead>
            <tbody>
              ${meta.rows.length ? meta.rows.map((e) => `<tr>
                ${cols.map((cName) => `<td>${U.esc(this.getDisplayValue(ctx, e, cName))}</td>`).join('')}
                ${customHeaders.map(() => `<td>&nbsp;</td>`).join('')}
              </tr>`).join('') : `<tr><td colspan="${cols.length + customHeaders.length}" class="empty-state">No rows match filters.</td></tr>`}
            </tbody>
          </table>
        </div>
        <div class="muted-note" style="margin-top:10px;text-align:center;">${U.esc(ctx.state.reportFooter)}</div>
      </div>

      ${U.renderPagination(meta, 'reports')}
    </div>`;
  },

  buildExportData(ctx) {
    const cols = ctx.state.reportCols.filter((col) => ctx.isAdmin() || !['National ID', 'Pension Number', 'Salary'].includes(col));
    const customHeaders = this.getCustomHeaders(ctx);
    const headers = [...cols.map((c) => c.replace(' ID', '')), ...customHeaders];
    const rows = this.getFiltered(ctx).map((e) => [
      ...cols.map((c) => this.getDisplayValue(ctx, e, c)),
      ...customHeaders.map(() => ''),
    ]);
    return { headers, rows };
  },

  exportCSV(ctx) {
    const { headers, rows } = this.buildExportData(ctx);
    const csvCell = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
    const csv = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'custom_employee_report.csv';
    a.click();
  },

  exportWord(ctx) {
    const U = window.PortalUtils;
    const { headers, rows } = this.buildExportData(ctx);
    const font = ctx.state.settings.export_font_family || 'Times New Roman';
    const html = `<html><head><meta charset="utf-8"><style>body{font-family:'${font}',serif;}table{width:100%;border-collapse:collapse;}th,td{border:1px solid #333;padding:6px;font-size:12px;text-align:left;}th{background:#eee;}</style></head><body>
      <h2 style="text-align:center;">${U.esc(ctx.state.reportTitle)}</h2>
      <p style="text-align:center;">${U.esc(ctx.state.reportHeader)}</p>
      <table><thead><tr>${headers.map((h) => `<th>${U.esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${U.esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <p style="text-align:center;margin-top:16px;font-size:11px;">${U.esc(ctx.state.reportFooter)}</p>
    </body></html>`;
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'custom_employee_report.doc';
    a.click();
  },

  printReport() { window.print(); },
};
