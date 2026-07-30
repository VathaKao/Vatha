/**
 * categories.js
 */
(async function () {
  if (!requireLogin()) return;
  renderShell('categories.html', 'Categories');
  const isAdmin = Auth.isAdmin();
  let activeType = '';
  let allCats = [];

  if (isAdmin) {
    document.getElementById('addCard').style.display = 'block';
    document.getElementById('catForm').addEventListener('submit', onSubmit);
    document.getElementById('catCancelBtn').addEventListener('click', resetForm);
  }

  document.querySelectorAll('.tab-bar button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-bar button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeType = btn.dataset.type;
      renderTable();
    });
  });

  await loadCategories();

  async function loadCategories() {
    const tbody = document.getElementById('catBody');
    tbody.innerHTML = `<tr><td colspan="6" class="text-muted">Loading...</td></tr>`;
    try {
      allCats = await apiCall('getCategories', {});
      renderTable();
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-muted">Unable to load categories.</td></tr>`;
      toast(err.message || 'Unable to load categories.', 'error');
    }
  }

  function renderTable() {
    const tbody = document.getElementById('catBody');
    const rows = activeType ? allCats.filter(c => c.Type === activeType) : allCats;
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="bi bi-tags"></i>No categories found.</div></td></tr>`;
      return;
    }
    tbody.innerHTML = rows.map(c => `
      <tr>
        <td>${escapeHtml(c.CategoryName)}</td>
        <td><span class="badge badge-${c.Type.toLowerCase()}">${c.Type}</span></td>
        <td>${escapeHtml(c.Description) || '—'}</td>
        <td><span class="badge badge-${c.Status === 'ACTIVE' ? 'active' : 'inactive'}">${c.Status}</span></td>
        <td>${formatDate(c.CreatedAt)}</td>
        <td class="row-actions">
          ${isAdmin ? `
          <button class="icon-action" title="Edit" onclick='editCat(${JSON.stringify(c).replace(/'/g, "&#39;")})'><i class="bi bi-pencil"></i></button>
          <button class="icon-action" title="${c.Status === 'ACTIVE' ? 'Deactivate' : 'Activate'}" onclick="toggleStatus('${c.CategoryID}','${c.Status}')"><i class="bi bi-toggle2-${c.Status === 'ACTIVE' ? 'on' : 'off'}"></i></button>
          <button class="icon-action danger" title="Delete" onclick="deleteCat('${c.CategoryID}')"><i class="bi bi-trash"></i></button>` : '—'}
        </td>
      </tr>`).join('');
  }

  async function onSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('cName').value.trim();
    if (!name) { toast('Category name is required.', 'warning'); return; }
    const editId = document.getElementById('cEditId').value;
    const payload = { categoryName: name, type: document.getElementById('cType').value, description: document.getElementById('cDescription').value.trim() };
    const btn = document.getElementById('catSubmitBtn');
    await withButtonLoading(btn, 'Saving...', async () => {
      try {
        if (editId) { payload.categoryId = editId; await apiCall('updateCategory', payload); toast('Category updated successfully.', 'success'); }
        else { await apiCall('addCategory', payload); toast('Category added successfully.', 'success'); }
        resetForm();
        await loadCategories();
      } catch (err) { toast(err.message || 'Unable to save category.', 'error'); }
    });
  }

  function resetForm() {
    document.getElementById('catForm').reset();
    document.getElementById('cEditId').value = '';
    document.getElementById('catSubmitBtn').innerHTML = '<i class="bi bi-plus-circle"></i> Add Category';
    document.getElementById('catCancelBtn').style.display = 'none';
  }

  window.editCat = function (c) {
    document.getElementById('cEditId').value = c.CategoryID;
    document.getElementById('cName').value = c.CategoryName;
    document.getElementById('cType').value = c.Type;
    document.getElementById('cDescription').value = c.Description || '';
    document.getElementById('catSubmitBtn').innerHTML = '<i class="bi bi-check2"></i> Save Changes';
    document.getElementById('catCancelBtn').style.display = 'inline-flex';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.toggleStatus = async function (id, currentStatus) {
    try {
      await apiCall('updateCategory', { categoryId: id, status: currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' });
      toast('Category status updated.', 'success');
      await loadCategories();
    } catch (err) { toast(err.message || 'Unable to update category.', 'error'); }
  };

  window.deleteCat = async function (id) {
    const ok = await confirmDialog('Are you sure you want to delete this category?', 'Delete Category');
    if (!ok) return;
    try {
      await apiCall('deleteCategory', { categoryId: id });
      toast('Category removed (deactivated instead of deleted if still in use).', 'success');
      await loadCategories();
    } catch (err) { toast(err.message || 'Unable to delete category.', 'error'); }
  };
})();
