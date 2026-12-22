/* DIGITAL EMPLOYEE PORTAL v2.1 — API Layer with Global Processing Loader */

window.PortalAPI = {
  _activeRequests: 0,

  getUrl() {
    return localStorage.getItem('dep_v2_url') || window.PORTAL_CONFIG.DEFAULT_APPS_SCRIPT_URL || '';
  },

  setUrl(url) {
    if (url) localStorage.setItem('dep_v2_url', url.trim());
    else localStorage.removeItem('dep_v2_url');
  },

  _showLoader(text) {
    this._activeRequests++;
    const el = document.getElementById('globalLoader');
    const lbl = document.getElementById('loaderText');
    if (lbl) lbl.textContent = text || 'Processing request...';
    if (el) el.classList.remove('hidden');
  },

  _hideLoader() {
    this._activeRequests = Math.max(0, this._activeRequests - 1);
    if (this._activeRequests === 0) {
      const el = document.getElementById('globalLoader');
      if (el) el.classList.add('hidden');
    }
  },

  async post(payload, actor, loaderText) {
    const url = this.getUrl();
    if (!url) throw new Error('Backend URL is not configured. Ask your Admin to set DEFAULT_APPS_SCRIPT_URL in js/config.js.');
    this._showLoader(loaderText || 'Processing request...');
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          ...payload,
          actor: actor || '',
          deviceInfo: navigator.userAgent.slice(0, 80),
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Request failed');
      return json;
    } finally {
      this._hideLoader();
    }
  },
};
