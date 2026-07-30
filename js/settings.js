/**
 * settings.js
 */
(async function () {
  if (!requireLogin()) return;
  renderShell('settings.html', 'Settings');

  document.getElementById('lightBtn').addEventListener('click', () => setTheme('light'));
  document.getElementById('darkBtn').addEventListener('click', () => setTheme('dark'));
  highlightThemeButtons();

  if (Auth.isAdmin()) {
    document.getElementById('adminSettingsCard').style.display = 'block';
    document.getElementById('demoDataCard').style.display = 'block';
    await loadSettings();
    document.getElementById('settingsForm').addEventListener('submit', onSaveSettings);
    document.getElementById('seedBtn').addEventListener('click', onSeedDemo);
  }

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('iem_theme', theme);
    updateDarkModeIcon(theme);
    highlightThemeButtons();
  }
  function highlightThemeButtons() {
    const cur = document.documentElement.getAttribute('data-theme');
    document.getElementById('lightBtn').classList.toggle('btn-accent', cur !== 'dark');
    document.getElementById('lightBtn').classList.toggle('btn-ghost', cur === 'dark');
    document.getElementById('darkBtn').classList.toggle('btn-accent', cur === 'dark');
    document.getElementById('darkBtn').classList.toggle('btn-ghost', cur !== 'dark');
  }

  async function loadSettings() {
    try {
      const s = await apiCall('getSettings', {});
      document.getElementById('sSystemName').value = s.SystemName || '';
      document.getElementById('sCurrency').value = s.Currency || '';
      document.getElementById('sCompanyName').value = s.CompanyName || '';
      document.getElementById('sDateFormat').value = s.DateFormat || '';
      document.getElementById('sTimezone').value = s.Timezone || '';
      document.getElementById('sLogo').value = s.Logo || '';
    } catch (err) { toast(err.message || 'Unable to load settings.', 'error'); }
  }

  async function onSaveSettings(e) {
    e.preventDefault();
    const btn = document.getElementById('settingsSaveBtn');
    await withButtonLoading(btn, 'Saving...', async () => {
      try {
        await apiCall('updateSettings', {
          SystemName: document.getElementById('sSystemName').value.trim(),
          Currency: document.getElementById('sCurrency').value.trim() || '$',
          CompanyName: document.getElementById('sCompanyName').value.trim(),
          DateFormat: document.getElementById('sDateFormat').value.trim(),
          Timezone: document.getElementById('sTimezone').value.trim(),
          Logo: document.getElementById('sLogo').value.trim()
        });
        toast('Settings updated successfully. Reloading...', 'success');
        setTimeout(() => window.location.reload(), 900);
      } catch (err) { toast(err.message || 'Unable to update settings.', 'error'); }
    });
  }

  async function onSeedDemo() {
    const ok = await confirmDialog('This will add several sample income and expense records tagged [DEMO] under your account. Continue?', 'Generate Sample Data');
    if (!ok) return;
    try {
      await apiCall('seedDemoData', {});
      toast('Sample data generated. Check your dashboard and transactions.', 'success');
    } catch (err) { toast(err.message || 'Unable to generate sample data.', 'error'); }
  }
})();
