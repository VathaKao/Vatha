/**
 * users.js — Admin-only user management.
 */
(async function () {
  if (!requireAdminPage()) return;
  renderShell('users.html', 'Users');
  const me = Auth.getUser();

  await loadUsers();

  document.getElementById('addUserBtn').addEventListener('click', () => openUserModal());
  document.getElementById('userCancelBtn').addEventListener('click', () => closeModal('userModal'));
  document.getElementById('resetCancelBtn').addEventListener('click', () => closeModal('resetModal'));
  document.getElementById('userForm').addEventListener('submit', onSaveUser);
  document.getElementById('resetForm').addEventListener('submit', onResetPassword);

  async function loadUsers() {
    const tbody = document.getElementById('userBody');
    tbody.innerHTML = `<tr><td colspan="9" class="text-muted">Loading...</td></tr>`;
    try {
      const users = await apiCall('getUsers', {});
      renderTable(users);
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="9" class="text-muted">Unable to load users.</td></tr>`;
      toast(err.message || 'Unable to load users.', 'error');
    }
  }

  function renderTable(users) {
    const tbody = document.getElementById('userBody');
    if (!users.length) { tbody.innerHTML = `<tr><td colspan="9"><div class="empty-state"><i class="bi bi-people"></i>No users found.</div></td></tr>`; return; }
    tbody.innerHTML = users.map(u => `
      <tr>
        <td>${escapeHtml(u.FullName)}</td>
        <td>${escapeHtml(u.Username)}</td>
        <td>${escapeHtml(u.Email)}</td>
        <td>${escapeHtml(u.Phone) || '—'}</td>
        <td><span class="badge badge-${u.Role.toLowerCase()}">${u.Role}</span></td>
        <td><span class="badge badge-${u.Status === 'ACTIVE' ? 'active' : 'inactive'}">${u.Status}</span></td>
        <td>${formatDate(u.CreatedAt)}</td>
        <td>${u.LastLogin ? formatDate(u.LastLogin) : '—'}</td>
        <td class="row-actions">
          <button class="icon-action" title="Edit" onclick='editUser(${JSON.stringify(u).replace(/'/g, "&#39;")})'><i class="bi bi-pencil"></i></button>
          <button class="icon-action" title="Reset Password" onclick="openReset('${u.UserID}')"><i class="bi bi-key"></i></button>
          ${u.UserID !== me.UserID ? `
          <button class="icon-action" title="${u.Status === 'ACTIVE' ? 'Deactivate' : 'Activate'}" onclick="toggleUserStatus('${u.UserID}','${u.Status}')"><i class="bi bi-toggle2-${u.Status === 'ACTIVE' ? 'on' : 'off'}"></i></button>
          <button class="icon-action danger" title="Delete" onclick="deleteUser('${u.UserID}')"><i class="bi bi-trash"></i></button>` : `<span class="text-faint" style="font-size:12px;">You</span>`}
        </td>
      </tr>`).join('');
  }

  function openUserModal() {
    document.getElementById('userModalTitle').textContent = 'Add User';
    document.getElementById('userForm').reset();
    document.getElementById('uEditId').value = '';
    document.getElementById('uPasswordGroup').style.display = 'flex';
    document.getElementById('uPassword').required = true;
    document.getElementById('userModal').classList.add('show');
  }

  window.editUser = function (u) {
    document.getElementById('userModalTitle').textContent = 'Edit User';
    document.getElementById('uEditId').value = u.UserID;
    document.getElementById('uFullName').value = u.FullName;
    document.getElementById('uUsername').value = u.Username;
    document.getElementById('uPhone').value = u.Phone || '';
    document.getElementById('uEmail').value = u.Email;
    document.getElementById('uRole').value = u.Role;
    document.getElementById('uPasswordGroup').style.display = 'none';
    document.getElementById('uPassword').required = false;
    document.getElementById('userModal').classList.add('show');
  };

  async function onSaveUser(e) {
    e.preventDefault();
    const editId = document.getElementById('uEditId').value;
    const btn = document.getElementById('userSaveBtn');
    await withButtonLoading(btn, 'Saving...', async () => {
      try {
        if (editId) {
          await apiCall('updateUser', {
            userId: editId,
            fullName: document.getElementById('uFullName').value.trim(),
            email: document.getElementById('uEmail').value.trim(),
            phone: document.getElementById('uPhone').value.trim(),
            role: document.getElementById('uRole').value
          });
          toast('User updated successfully.', 'success');
        } else {
          await apiCall('addUser', {
            fullName: document.getElementById('uFullName').value.trim(),
            username: document.getElementById('uUsername').value.trim(),
            email: document.getElementById('uEmail').value.trim(),
            phone: document.getElementById('uPhone').value.trim(),
            role: document.getElementById('uRole').value,
            password: document.getElementById('uPassword').value
          });
          toast('User created successfully.', 'success');
        }
        closeModal('userModal');
        await loadUsers();
      } catch (err) { toast(err.message || 'Unable to save user.', 'error'); }
    });
  }

  window.openReset = function (userId) {
    document.getElementById('resetUserId').value = userId;
    document.getElementById('resetPassword').value = '';
    document.getElementById('resetModal').classList.add('show');
  };

  async function onResetPassword(e) {
    e.preventDefault();
    const btn = document.getElementById('resetSaveBtn');
    await withButtonLoading(btn, 'Resetting...', async () => {
      try {
        await apiCall('resetUserPassword', { userId: document.getElementById('resetUserId').value, newPassword: document.getElementById('resetPassword').value });
        toast('Password reset successfully.', 'success');
        closeModal('resetModal');
      } catch (err) { toast(err.message || 'Unable to reset password.', 'error'); }
    });
  }

  window.toggleUserStatus = async function (userId, status) {
    const goingTo = status === 'ACTIVE' ? 'deactivate' : 'activate';
    const ok = await confirmDialog(`Are you sure you want to ${goingTo} this user?`, 'Confirm');
    if (!ok) return;
    try {
      await apiCall('updateUserStatus', { userId, status: status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' });
      toast('User status updated.', 'success');
      await loadUsers();
    } catch (err) { toast(err.message || 'Unable to update status.', 'error'); }
  };

  window.deleteUser = async function (userId) {
    const ok = await confirmDialog('Are you sure you want to delete this user? Their transactions will remain but will no longer be linked to an active account.', 'Delete User');
    if (!ok) return;
    try {
      await apiCall('deleteUser', { userId });
      toast('User deleted successfully.', 'success');
      await loadUsers();
    } catch (err) { toast(err.message || 'Unable to delete user.', 'error'); }
  };

  function closeModal(id) { document.getElementById(id).classList.remove('show'); }
})();
