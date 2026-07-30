/**
 * activity-logs.js — Admin-only.
 */
(async function () {
  if (!requireAdminPage()) return;
  renderShell('activity-logs.html', 'Activity Logs');

  let allLogs = [];
  await loadLogs();
  document.getElementById('logSearch').addEventListener('input', (e) => render(e.target.value.trim().toLowerCase()));

  async function loadLogs() {
    const tbody = document.getElementById('logBody');
    tbody.innerHTML = `<tr><td colspan="5" class="text-muted">Loading...</td></tr>`;
    try {
      allLogs = await apiCall('getActivityLogs', { limit: 500 });
      render('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-muted">Unable to load activity logs.</td></tr>`;
      toast(err.message || 'Unable to load activity logs.', 'error');
    }
  }

  function render(filterText) {
    const tbody = document.getElementById('logBody');
    const rows = filterText ? allLogs.filter(l =>
      String(l.Username).toLowerCase().includes(filterText) || String(l.Action).toLowerCase().includes(filterText) || String(l.Module).toLowerCase().includes(filterText)
    ) : allLogs;
    if (!rows.length) { tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><i class="bi bi-clock-history"></i>No activity found.</div></td></tr>`; return; }
    tbody.innerHTML = rows.map(l => `
      <tr>
        <td>${escapeHtml(l.Username)}</td>
        <td><span class="badge badge-user">${escapeHtml(l.Action)}</span></td>
        <td>${escapeHtml(l.Module)}</td>
        <td>${escapeHtml(l.Description)}</td>
        <td class="mono text-muted" style="font-size:12.5px;">${escapeHtml(l.Timestamp)}</td>
      </tr>`).join('');
  }
})();
