/* DIGITAL EMPLOYEE PORTAL v3.0 — Home & Demographic Dashboard View */

window.HomeView = {
  render(container, ctx) {
    const U = window.PortalUtils;
    const emps = ctx.getScopedEmployees();
    const total = emps.length;

    // Contact Center = sum of 905 CALL CENTER (DPT-001) + Digital Media & Key Customer (DPT-002)
    const dpt905 = emps.filter((e) => e['Department ID'] === 'DPT-001').length;
    const dptDm = emps.filter((e) => e['Department ID'] === 'DPT-002').length;
    const contactCenterTotal = dpt905 + dptDm;

    const statusCounts = {};
    emps.forEach((e) => {
      const st = e['Employment Status'] || 'Unspecified';
      statusCounts[st] = (statusCounts[st] || 0) + 1;
    });

    const deptCounts = {};
    emps.forEach((e) => {
      const d = e['Department ID'] || 'Unassigned';
      if (!deptCounts[d]) deptCounts[d] = { male: 0, female: 0, other: 0, total: 0 };
      const g = String(e['Gender'] || '').toLowerCase();
      if (g === 'male') deptCounts[d].male++;
      else if (g === 'female') deptCounts[d].female++;
      else deptCounts[d].other++;
      deptCounts[d].total++;
    });

    const maxDept = Math.max(1, ...Object.values(deptCounts).map((d) => d.total),
      ...Object.keys(deptCounts).map((id) => parseInt(ctx.state.settings['staff_plan_' + id] || '0', 10) || 0));

    const deptStackedHtml = Object.keys(deptCounts).length ? Object.entries(deptCounts).map(([dId, d]) => {
      const plan = parseInt(ctx.state.settings['staff_plan_' + dId] || '0', 10) || 0;
      const malePct = (d.male / maxDept) * 100;
      const femalePct = (d.female / maxDept) * 100;
      const planPct = plan > 0 ? Math.min(99, (plan / maxDept) * 100) : 0;
      return `<div class="stacked-row">
        <div class="stacked-head">
          <strong>${U.esc(ctx.refName('departments', dId))}</strong>
          <span>Male: <strong>${d.male}</strong> | Female: <strong>${d.female}</strong> | Total: <strong>${d.total}</strong>${plan > 0 ? ` / Plan: <strong>${plan}</strong>` : ''}</span>
        </div>
        <div class="stacked-track">
          ${d.male > 0 ? `<div class="seg-male" style="width:${malePct}%">${d.male}</div>` : ''}
          ${d.female > 0 ? `<div class="seg-female" style="width:${femalePct}%">${d.female}</div>` : ''}
          ${plan > 0 ? `<div class="plan-marker" style="left:${planPct}%" title="Staff Plan: ${plan}"></div>` : ''}
        </div>
      </div>`;
    }).join('') : '<div class="empty-state">No employee data available in your scope.</div>';

    const dynamicMetric = ctx.state.chartMetric || 'status';
    const dynamicStyle = ctx.state.chartStyle || 'bars';
    const metricMap = {};
    emps.forEach((e) => {
      let key = 'Unspecified';
      if (dynamicMetric === 'status') key = e['Employment Status'] || 'Unspecified';
      else if (dynamicMetric === 'gender') key = e['Gender'] || 'Unspecified';
      else if (dynamicMetric === 'role') key = ctx.refName('roles', e['Role ID']);
      else if (dynamicMetric === 'grade') key = ctx.refName('grades', e['Grade ID']);
      else if (dynamicMetric === 'group') key = ctx.refName('groups', e['Group ID']);
      metricMap[key] = (metricMap[key] || 0) + 1;
    });

    const entries = Object.entries(metricMap).sort((a, b) => b[1] - a[1]);
    const maxVal = Math.max(1, ...entries.map((x) => x[1]));
    const palette = ['#68BF70', '#FAA24B', '#3b82f6', '#8b5cf6', '#14b8a6', '#f43f5e', '#64748b'];

    let dynamicChartHtml = '';
    if (dynamicStyle === 'donut' && entries.length) {
      let acc = 0;
      const stops = entries.map(([, val], idx) => {
        const pct = (val / Math.max(1, total)) * 100;
        const start = acc;
        acc += pct;
        return `${palette[idx % palette.length]} ${start.toFixed(1)}% ${acc.toFixed(1)}%`;
      }).join(', ');
      dynamicChartHtml = `<div class="donut-wrap">
        <div class="donut" style="background:conic-gradient(${stops})">
          <div class="donut-hole">${total}<small>Total</small></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;font-size:12.5px;">
          ${entries.map(([k, v], idx) => `<div><span class="legend-dot" style="background:${palette[idx % palette.length]}"></span>${U.esc(k)}: <strong>${v}</strong> (${((v / Math.max(1, total)) * 100).toFixed(0)}%)</div>`).join('')}
        </div>
      </div>`;
    } else {
      dynamicChartHtml = entries.length ? entries.map(([k, v], idx) => `
        <div class="bar-row">
          <span title="${U.esc(k)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${U.esc(k)}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${(v / maxVal) * 100}%;background:${palette[idx % palette.length]}"></div></div>
          <strong style="text-align:right;">${v}</strong>
        </div>`).join('') : '<div class="empty-state">No records.</div>';
    }

    const openReqs = (ctx.state.data.requests || []).filter((r) => !['Completed', 'Cancelled'].includes(r['Status'])).length;
    const statusKpis = Object.entries(statusCounts).map(([st, cnt]) =>
      `<div class="kpi ${st === 'Active' ? '' : 'orange'}"><div class="kpi-label">${U.esc(st)}</div><div class="kpi-val">${cnt}</div></div>`
    ).join('');

    const quickBtns = ctx.isAdmin()
      ? `<button class="btn btn-primary btn-sm" onclick="App.openRecordModal('employees')">+ Add Employee</button>
         <button class="btn btn-secondary btn-sm" onclick="App.switchView('rbac')">Role Rights</button>
         <button class="btn btn-sm" onclick="App.switchView('org')">Organization</button>
         <button class="btn btn-sm" onclick="App.switchView('reports')">Custom Report</button>
         <button class="btn btn-sm" onclick="App.switchView('audits')">Login Audits</button>`
      : `<button class="btn btn-primary btn-sm" onclick="App.switchView('profile')">My Profile</button>
         <button class="btn btn-secondary btn-sm" onclick="App.openRecordModal('requests', null, '${U.esc(ctx.state.user?.['Employee ID'])}')">+ New Request</button>
         <button class="btn btn-sm" onclick="App.switchView('employees')">Employee List</button>
         <button class="btn btn-sm" onclick="App.switchView('reports')">Custom Report</button>`;

    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi"><div class="kpi-label">Total Employees</div><div class="kpi-val">${total}</div><div class="kpi-sub">${ctx.isAdmin() ? 'All Departments' : 'Your Role Scope'}</div></div>
        <div class="kpi orange"><div class="kpi-label">Contact Center Total</div><div class="kpi-val">${contactCenterTotal}</div><div class="kpi-sub">905 (${dpt905}) + Digital Media (${dptDm})</div></div>
        <div class="kpi orange"><div class="kpi-label">Open Requests</div><div class="kpi-val">${openReqs}</div><div class="kpi-sub">Assigned / In Queue</div></div>
        ${statusKpis}
      </div>

      <div class="card">
        <div class="card-header"><h3>Quick Actions (${ctx.isAdmin() ? 'Admin' : 'Role-Scoped'})</h3></div>
        <div class="card-body" style="display:flex;gap:8px;flex-wrap:wrap;">${quickBtns}</div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3>Headcount by Department (Male / Female + Staff Plan)</h3></div>
          <div class="card-body">
            <div class="chart-legend">
              <span><span class="legend-dot" style="background:var(--primary)"></span>Male</span>
              <span><span class="legend-dot" style="background:var(--secondary)"></span>Female</span>
              <span><span class="legend-dot" style="background:var(--text);width:4px;height:12px;"></span>Staff Plan Threshold</span>
            </div>
            ${deptStackedHtml}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3>Dynamic Demographic View</h3>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <select onchange="App.setChartOpt('chartMetric', this.value)" style="padding:4px 8px;border-radius:6px;border:1px solid var(--border);background:var(--surface);color:var(--text);">
                <option value="status" ${dynamicMetric === 'status' ? 'selected' : ''}>By Status</option>
                <option value="gender" ${dynamicMetric === 'gender' ? 'selected' : ''}>By Gender</option>
                <option value="role" ${dynamicMetric === 'role' ? 'selected' : ''}>By Role</option>
                <option value="grade" ${dynamicMetric === 'grade' ? 'selected' : ''}>By Grade</option>
                <option value="group" ${dynamicMetric === 'group' ? 'selected' : ''}>By Group</option>
              </select>
              <select onchange="App.setChartOpt('chartStyle', this.value)" style="padding:4px 8px;border-radius:6px;border:1px solid var(--border);background:var(--surface);color:var(--text);">
                <option value="bars" ${dynamicStyle === 'bars' ? 'selected' : ''}>Bar Chart</option>
                <option value="donut" ${dynamicStyle === 'donut' ? 'selected' : ''}>Donut Chart</option>
              </select>
            </div>
          </div>
          <div class="card-body">${dynamicChartHtml}</div>
        </div>
      </div>`;
  },
};
