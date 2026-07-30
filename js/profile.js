/**
 * profile.js
 */
(async function () {
  if (!requireLogin()) return;
  renderShell('profile.html', 'Profile');

  let profile;
  try {
    profile = await apiCall('getProfile', {});
  } catch (err) {
    toast(err.message || 'Unable to load profile.', 'error');
    return;
  }

  fillForm(profile);

  document.getElementById('profileForm').addEventListener('submit', onSaveProfile);
  document.getElementById('passwordForm').addEventListener('submit', onChangePassword);

  function fillForm(p) {
    const initials = (p.FullName || p.Username || '?').trim().split(/\s+/).map(s => s[0]).slice(0, 2).join('').toUpperCase();
    document.getElementById('profileAvatar').textContent = initials;
    document.getElementById('profileName').textContent = p.FullName;
    document.getElementById('profileMeta').textContent = p.Role + ' · Joined ' + formatDate(p.CreatedAt);
    document.getElementById('pFullName').value = p.FullName;
    document.getElementById('pUsername').value = p.Username;
    document.getElementById('pPhone').value = p.Phone || '';
    document.getElementById('pEmail').value = p.Email;
  }

  async function onSaveProfile(e) {
    e.preventDefault();
    const btn = document.getElementById('profileSaveBtn');
    await withButtonLoading(btn, 'Saving...', async () => {
      try {
        const updated = await apiCall('updateProfile', {
          fullName: document.getElementById('pFullName').value.trim(),
          email: document.getElementById('pEmail').value.trim(),
          phone: document.getElementById('pPhone').value.trim()
        });
        const user = Auth.getUser();
        Object.assign(user, updated);
        const remember = !!localStorage.getItem('iem_token');
        Auth.setSession(Auth.getToken(), user, remember);
        fillForm(updated);
        toast('Profile updated successfully.', 'success');
      } catch (err) { toast(err.message || 'Unable to update profile.', 'error'); }
    });
  }

  async function onChangePassword(e) {
    e.preventDefault();
    const newPw = document.getElementById('pwNew').value;
    const confirmPw = document.getElementById('pwConfirm').value;
    if (newPw !== confirmPw) { toast('New passwords do not match.', 'warning'); return; }
    const btn = document.getElementById('pwSaveBtn');
    await withButtonLoading(btn, 'Updating...', async () => {
      try {
        await apiCall('changePassword', { currentPassword: document.getElementById('pwCurrent').value, newPassword: newPw, confirmPassword: confirmPw });
        toast('Password changed successfully.', 'success');
        document.getElementById('passwordForm').reset();
      } catch (err) { toast(err.message || 'Unable to change password.', 'error'); }
    });
  }
})();
