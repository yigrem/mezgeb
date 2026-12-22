/* DIGITAL EMPLOYEE PORTAL v3.0 — Requests with Responsible Person Workflow & Transfers */

window.RequestsView = {
  render(container, ctx) {
    const U = window.PortalUtils;
    const myId = String(ctx.state.user?.['Employee ID'] || '').trim().toUpperCase();
    const rows = (ctx.state.data.requests || []).slice().reverse();
    const pg = ctx.getPagination('requests');
    const meta = U.paginate(rows, pg.page, pg.pageSize);

    const html = meta.rows.length ? meta.rows.map((r) => {
      const respId = String(r['Responsible Employee ID'] || 'EMP-0001').trim().toUpperCase();
      const canAct = myId === respId;
      const docLink = r['Document URL']
        ? `<a href="${U.esc(r['Document URL'])}" target="_blank" rel="noopener">View</a>`
        : '—';
      return `<tr>
        <td><strong>${U.esc(r['Request ID'])}</strong></td>
        <td>${U.esc(ctx.refName('employees', r['Employee ID']))}</td>
        <td>${U.esc(r['Request Category'])}</td>
        <td>${U.esc(r['Description / Reason'])}</td>
        <td><strong>${U.esc(ctx.refName('employees', respId))}</strong> <span class="muted-note">(${U.esc(respId)})</span></td>
        <td>${docLink}</td>
        <td>${U.badge(r['Status'])}</td>
        <td>${U.esc(r['Handled By'] || '—')}</td>
        <td>${U.esc(r['Mandatory Remark'] || '—')}</td>
        <td>
          ${canAct
            ? `<button class="btn btn-sm btn-secondary" onclick="App.openReqStatus('${U.esc(r['Request ID'])}', '${U.esc(r['Status'])}', '${U.esc(respId)}')">Update / Transfer</button>`
            : `<span class="muted-note">Locked (Assigned to ${U.esc(respId)})</span>`}
        </td>
      </tr>`;
    }).join('') : '<tr><td colspan="10" class="empty-state">No requests found.</td></tr>';

    container.innerHTML = `<div class="card">
      <div class="card-header">
        <div>
          <h3>Requests Queue</h3>
          <div class="muted-note">New requests auto-assign to your Supervisor (or Admin if none). Only the assigned responsible person can update or transfer.</div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="App.openRecordModal('requests', null, '${U.esc(myId)}')">+ New Request</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>Request ID</th><th>Owner</th><th>Category</th><th>Reason</th>
            <th>Responsible Person</th><th>Attachment</th><th>Status</th>
            <th>Last Handled By</th><th>Mandatory Remark</th><th>Action</th>
          </tr></thead>
          <tbody>${html}</tbody>
        </table>
      </div>
      ${U.renderPagination(meta, 'requests')}
    </div>`;
  },
};
