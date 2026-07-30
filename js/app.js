/**
 * app.js
 * Renders the shared sidebar/topbar shell on every protected page,
 * enforces the login guard, and provides small shared UI utilities
 * (toasts, confirm dialogs, loading indicator, dark mode, formatting).
 */

const NAV_ITEMS = [
  { page: 'dashboard.html', icon: 'bi-speedometer2', label: 'Dashboard' },
  { page: 'income.html', icon: 'bi-graph-up-arrow', label: 'Income' },
  { page: 'expenses.html', icon: 'bi-graph-down-arrow', label: 'Expenses' },
  { page: 'transactions.html', icon: 'bi-list-check', label: 'Transactions' },
  { page: 'categories.html', icon: 'bi-tags', label: 'Categories' },
  { page: 'reports.html', icon: 'bi-bar-chart-line', label: 'Reports' },
  { page: 'users.html', icon: 'bi-people', label: 'Users', adminOnly: true },
  { page: 'activity-logs.html', icon: 'bi-clock-history', label: 'Activity Logs', adminOnly: true },
  { page: 'settings.html', icon: 'bi-gear', label: 'Settings' }
];

/** Call at the top of every protected page. Redirects to login if not authenticated. */
function requireLogin() {
  if (!Auth.isLoggedIn()) {
    window.location.href = 'login.html';
    return false;
  }
  return true;
}

function requireAdminPage() {
  if (!requireLogin()) return false;
  if (!Auth.isAdmin()) {
    toast('You do not have permission to view that page.', 'error');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 1000);
    return false;
  }
  return true;
}

/** Builds the sidebar + topbar shell around <main id="page-content">. Call after requireLogin(). */
function renderShell(activePage, pageTitle) {
  const user = Auth.getUser();
  const isAdmin = Auth.isAdmin();
  const initials = (user.FullName || user.Username || '?').trim().split(/\s+/).map(s => s[0]).slice(0, 2).join('').toUpperCase();

  const navHtml = NAV_ITEMS.filter(item => !item.adminOnly || isAdmin).map(item => `
    <a href="${item.page}" class="nav-link ${item.page === activePage ? 'active' : ''}">
      <i class="bi ${item.icon}"></i><span>${item.label}</span>
    </a>`).join('');

  document.getElementById('sidebar').innerHTML = `
    <div class="sidebar-brand">
      <i class="bi bi-wallet2"></i>
      <span class="brand-text" id="brandText">${CONFIG.SYSTEM_NAME}</span>
    </div>
    <nav class="sidebar-nav">${navHtml}</nav>
    <div class="sidebar-footer">
      <a href="#" id="logoutBtn" class="nav-link"><i class="bi bi-box-arrow-right"></i><span>Logout</span></a>
    </div>`;

  document.getElementById('topbar').innerHTML = `
    <button id="menuToggle" class="icon-btn mobile-only" aria-label="Toggle menu"><i class="bi bi-list"></i></button>
    <h1 class="page-title">${pageTitle || ''}</h1>
    <div class="topbar-actions">
      <button id="darkModeToggle" class="icon-btn" aria-label="Toggle dark mode"><i class="bi bi-moon-stars"></i></button>
      <div class="user-menu">
        <button id="userMenuBtn" class="user-chip">
          <span class="avatar">${initials}</span>
          <span class="user-name">${user.FullName || user.Username}</span>
          <i class="bi bi-chevron-down"></i>
        </button>
        <div class="user-dropdown" id="userDropdown">
          <a href="profile.html"><i class="bi bi-person"></i> Profile</a>
          <a href="settings.html"><i class="bi bi-gear"></i> Settings</a>
          <a href="#" id="logoutBtn2"><i class="bi bi-box-arrow-right"></i> Logout</a>
        </div>
      </div>
    </div>`;

  document.getElementById('logoutBtn').addEventListener('click', doLogout);
  document.getElementById('logoutBtn2').addEventListener('click', doLogout);
  document.getElementById('menuToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });
  document.getElementById('userMenuBtn').addEventListener('click', () => {
    document.getElementById('userDropdown').classList.toggle('open');
  });
  document.addEventListener('click', (e) => {
    const dd = document.getElementById('userDropdown');
    if (dd && dd.classList.contains('open') && !e.target.closest('.user-menu')) dd.classList.remove('open');
  });

  initDarkMode();
  loadSystemName();
}

async function loadSystemName() {
  try {
    const settings = await apiCall('getSettings', {}, true);
    if (settings && settings.SystemName) {
      const el = document.getElementById('brandText');
      if (el) el.textContent = settings.SystemName;
      document.title = settings.SystemName + (document.title.includes('-') ? ' - ' + document.title.split('-').slice(1).join('-').trim() : '');
      CONFIG.CURRENCY = settings.Currency || CONFIG.CURRENCY;
    }
  } catch (e) { /* non-fatal */ }
}

function doLogout(e) {
  if (e) e.preventDefault();
  apiCall('logout', {}, true).catch(() => {}).finally(() => {
    Auth.clearSession();
    window.location.href = 'login.html';
  });
}

// ============ DARK MODE ============
function initDarkMode() {
  const saved = localStorage.getItem('iem_theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  updateDarkModeIcon(saved);
  const btn = document.getElementById('darkModeToggle');
  if (btn) btn.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('iem_theme', next);
    updateDarkModeIcon(next);
  });
}
function updateDarkModeIcon(theme) {
  const btn = document.getElementById('darkModeToggle');
  if (btn) btn.innerHTML = theme === 'dark' ? '<i class="bi bi-sun"></i>' : '<i class="bi bi-moon-stars"></i>';
}
(function applyEarlyTheme() {
  document.documentElement.setAttribute('data-theme', localStorage.getItem('iem_theme') || 'light');
})();

// ============ TOASTS ============
function toast(message, type) {
  type = type || 'success';
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success: 'bi-check-circle-fill', error: 'bi-x-circle-fill', warning: 'bi-exclamation-triangle-fill' };
  const el = document.createElement('div');
  el.className = `toast-item toast-${type}`;
  el.innerHTML = `<i class="bi ${icons[type] || icons.success}"></i><span>${message}</span>`;
  container.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 4000);
}

// ============ CONFIRM DIALOG ============
function confirmDialog(message, title) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-box modal-sm">
        <h3>${title || 'Are you sure?'}</h3>
        <p>${message}</p>
        <div class="modal-actions">
          <button class="btn btn-ghost" data-action="cancel">Cancel</button>
          <button class="btn btn-danger" data-action="confirm">Delete</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('show'));
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.dataset.action === 'cancel') { close(false); }
      if (e.target.dataset.action === 'confirm') { close(true); }
    });
    function close(result) {
      overlay.classList.remove('show');
      setTimeout(() => overlay.remove(), 200);
      resolve(result);
    }
  });
}

// ============ LOADING ============
let loadingCount = 0;
function showLoading() {
  loadingCount++;
  let el = document.getElementById('globalLoading');
  if (!el) {
    el = document.createElement('div');
    el.id = 'globalLoading';
    el.className = 'global-loading';
    el.innerHTML = '<div class="spinner"></div>';
    document.body.appendChild(el);
  }
  el.classList.add('show');
}
function hideLoading() {
  loadingCount = Math.max(0, loadingCount - 1);
  if (loadingCount === 0) {
    const el = document.getElementById('globalLoading');
    if (el) el.classList.remove('show');
  }
}

// ============ FORMAT HELPERS ============
function formatMoney(n) {
  const num = Number(n) || 0;
  return (CONFIG.CURRENCY || '$') + num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function formatDate(d) {
  if (!d) return '';
  const str = String(d);
  return str.length >= 10 ? str.slice(0, 10) : str;
}
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str === undefined || str === null ? '' : String(str);
  return div.innerHTML;
}

/** Disables a submit button and shows "Saving..." while an async action runs. */
async function withButtonLoading(button, busyText, fn) {
  const original = button.innerHTML;
  button.disabled = true;
  button.innerHTML = `<span class="btn-spinner"></span> ${busyText || 'Saving...'}`;
  try {
    return await fn();
  } finally {
    button.disabled = false;
    button.innerHTML = original;
  }
}
