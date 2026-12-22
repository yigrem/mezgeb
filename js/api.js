/* DIGITAL EMPLOYEE PORTAL v2.0 — API Layer (Apps Script Web App POST transport) */

window.PortalAPI = {
  getUrl() {
    return localStorage.getItem('dep_v2_url') || window.PORTAL_CONFIG.DEFAULT_APPS_SCRIPT_URL || '';
  },

  setUrl(url) {
    if (url) localStorage.setItem('dep_v2_url', url.trim());
    else localStorage.removeItem('dep_v2_url');
  },

  async post(payload, actor) {
    const url = this.getUrl();
    if (!url) throw new Error('No Apps Script URL configured.');
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        ...payload,
        actor: actor || 'HR Admin',
        deviceInfo: navigator.userAgent.slice(0, 80),
      }),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Request failed');
    return json;
  },
};

