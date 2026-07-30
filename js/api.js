/**
 * api.js
 * Thin wrapper around fetch() for talking to the Google Apps Script backend.
 * Uses a text/plain POST body (no custom headers) so the browser does not
 * send a CORS preflight request, which Apps Script Web Apps do not support well.
 */

const Auth = {
  getToken() { return localStorage.getItem('iem_token') || sessionStorage.getItem('iem_token'); },
  getUser() {
    const raw = localStorage.getItem('iem_user') || sessionStorage.getItem('iem_user');
    return raw ? JSON.parse(raw) : null;
  },
  setSession(token, user, remember) {
    const store = remember ? localStorage : sessionStorage;
    store.setItem('iem_token', token);
    store.setItem('iem_user', JSON.stringify(user));
  },
  clearSession() {
    localStorage.removeItem('iem_token'); localStorage.removeItem('iem_user');
    sessionStorage.removeItem('iem_token'); sessionStorage.removeItem('iem_user');
  },
  isLoggedIn() { return !!this.getToken(); },
  isAdmin() { const u = this.getUser(); return u && u.Role === 'ADMIN'; }
};

/**
 * Calls the backend API.
 * @param {string} action - matches an ACTIONS key in the Apps Script router.
 * @param {object} payload - additional fields sent with the request.
 * @param {boolean} silent - if true, does not show the global loading indicator.
 */
async function apiCall(action, payload, silent) {
  if (!CONFIG.API_URL || CONFIG.API_URL.indexOf('YOUR_') === 0) {
    throw new ApiClientError('The backend API URL has not been configured yet. Update js/config.js.');
  }
  if (!silent) showLoading();
  try {
    const body = Object.assign({ action, token: Auth.getToken() }, payload || {});
    let res;
    try {
      res = await fetch(CONFIG.API_URL, {
        method: 'POST',
        body: JSON.stringify(body)
      });
    } catch (netErr) {
      throw new ApiClientError('Could not reach the server. Check your internet connection and try again.');
    }
    let json;
    try {
      json = await res.json();
    } catch (parseErr) {
      throw new ApiClientError('The server returned an unexpected response.');
    }
    if (!json.success) {
      if (json.error === 'UNAUTHORIZED') {
        Auth.clearSession();
        toast('Your session has expired. Please log in again.', 'warning');
        setTimeout(() => { window.location.href = 'login.html'; }, 1200);
      }
      throw new ApiClientError(json.message || 'Something went wrong.', json.error);
    }
    return json.data;
  } finally {
    if (!silent) hideLoading();
  }
}

class ApiClientError extends Error {
  constructor(message, code) { super(message); this.code = code; }
}
