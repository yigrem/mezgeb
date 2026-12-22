/* DIGITAL EMPLOYEE PORTAL v3.0 — Shared Helpers, Pagination & Image Compression */

window.PortalUtils = {
  $: (id) => document.getElementById(id),

  esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  badge(val) {
    const s = String(val || '—');
    const l = s.toLowerCase();
    if (['active', 'approved', 'completed', 'login success', 'true', 'yes'].includes(l)) return `<span class="badge badge-green">${this.esc(s)}</span>`;
    if (['new', 'in progress', 'pending', 'escalated', 'probation', 'on leave', 'account locked'].includes(l)) return `<span class="badge badge-orange">${this.esc(s)}</span>`;
    if (['inactive', 'terminated', 'resigned', 'cancelled', 'rejected', 'locked', 'expired', 'login failed', 'false', 'no'].includes(l)) return `<span class="badge badge-red">${this.esc(s)}</span>`;
    return `<span class="badge badge-gray">${this.esc(s)}</span>`;
  },

  paginate(rows, page, pageSize) {
    const total = rows.length;
    const size = Math.max(1, Number(pageSize) || 15);
    const totalPages = Math.max(1, Math.ceil(total / size));
    const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const start = (current - 1) * size;
    return {
      rows: rows.slice(start, start + size),
      total,
      page: current,
      pageSize: size,
      totalPages,
      from: total === 0 ? 0 : start + 1,
      to: Math.min(start + size, total),
    };
  },

  renderPagination(meta, key, sizes = [10, 15, 25, 50, 100]) {
    if (meta.total === 0) return '';
    return `<div class="pagination-bar no-print">
      <span>Showing <strong>${meta.from}–${meta.to}</strong> of <strong>${meta.total}</strong> records</span>
      <div class="pagination-controls">
        <label style="color:var(--muted);">Rows:</label>
        <select onchange="App.setPageSize('${key}', this.value)">
          ${sizes.map((s) => `<option value="${s}" ${meta.pageSize === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
        <button class="btn btn-sm" ${meta.page <= 1 ? 'disabled' : ''} onclick="App.setPage('${key}', 1)">&laquo;</button>
        <button class="btn btn-sm" ${meta.page <= 1 ? 'disabled' : ''} onclick="App.setPage('${key}', ${meta.page - 1})">Prev</button>
        <span style="padding:0 6px;">Page <strong>${meta.page}</strong> / ${meta.totalPages}</span>
        <button class="btn btn-sm" ${meta.page >= meta.totalPages ? 'disabled' : ''} onclick="App.setPage('${key}', ${meta.page + 1})">Next</button>
        <button class="btn btn-sm" ${meta.page >= meta.totalPages ? 'disabled' : ''} onclick="App.setPage('${key}', ${meta.totalPages})">&raquo;</button>
      </div>
    </div>`;
  },

  compressImage(file, maxDim = 500, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image format.'));
        img.onload = () => {
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve({ base64Data: dataUrl.split(',')[1], mimeType: 'image/jpeg' });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  },

  readFileBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.onload = () => resolve({
        base64Data: String(reader.result).split(',')[1],
        mimeType: file.type || 'application/octet-stream',
        fileName: file.name || 'attachment',
      });
      reader.readAsDataURL(file);
    });
  },

  formatPhotoUrl(url) {
    if (!url) return '';
    const m = String(url).match(/\/d\/([a-zA-Z0-9_-]+)/) || String(url).match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w400`;
    return url;
  },
};
