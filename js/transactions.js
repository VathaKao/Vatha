/**
 * transactions.js
 */
(async function () {
  if (!requireLogin()) return;
  renderShell('transactions.html', 'Transactions');
  const isAdmin = Auth.isAdmin();

  let currentPage = 1, pageSize = 10;
  let allCategories = [];

  if (isAdmin) {
    document.getElementById('userFilterGroup').style.display = 'flex';
    loadUsersFilter();
  }

  await loadCategories();
  await loadList();

  document.getElementById('searchBtn').addEventListener('click', () => { currentPage = 1; loadList(); });
  document.getElementById('resetBtn').addEventListener('click', () => {
    ['fltKeyword', 'fltType', 'fltCategory', 'fltPayment', 'fltFrom', 'fltTo', 'fltUser'].forEach(id => {
      const el = document.getElementById(id); if (el) el.value = '';
    });
    currentPage = 1; loadList();
  });
  document.getElementById('exportBtn').addEventListener('click', exportCsv);
  document.getElementById('printBtn').addEventListener('click', () => window.print());
  document.getElementById('fltKeyword').addEventListener('keydown', e => { if (e.key === 'Enter') { currentPage = 1; loadList(); } });
  document.getElementById('editCancelBtn').addEventListener('click', closeModal);
  document.getElementById('editForm').addEventListener('submit', onSaveEdit);

  async function loadUsersFilter() {
    try {
      const users = await apiCall('getUsers', {}, true);
      document.getElementById('fltUser').innerHTML = '<option value="">All Users</option>' +
        users.map(u => `<option value="${u.UserID}">${escapeHtml(u.FullName)} (${escapeHtml(u.Username)})</option>`).join('');
    } catch (e) { /* non-fatal */ }
  }

  async function loadCategories() {
    try {
      allCategories = await apiCall('getCategories', {}, true);
      document.getElementById('fltCategory').innerHTML = '<option value="">All</option>' +
        allCategories.map(c => `<option value="${escapeHtml(c.CategoryName)}">${escapeHtml(c.CategoryName)}</option>`).join('');
    } catch (e) { /* non-fatal */ }
  }

  function currentFilters() {
    return {
      keyword: document.getElementById('fltKeyword').value.trim(),
      type: document.getElementById('fltType').value,
      category: document.getElementById('fltCategory').value,
      paymentMethod: document.getElementById('fltPayment').value,
      dateFrom: document.getElementById('fltFrom').value,
      dateTo: document.getElementById('fltTo').value,
      userId: isAdmin ? document.getElementById('fltUser').value : undefined
    };
  }

  async function loadList() {
    const tbody = document.getElementById('txBody');
    tbody.innerHTML = `<tr><td colspan="9" class="text-muted">Loading...</td></tr>`;
    try {
      const data = await apiCall('getTransactions', Object.assign(currentFilters(), { page: currentPage, pageSize }));
      renderTable(data.transactions);
      renderPagination(data.total, data.page, data.pageSize);
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="9" class="text-muted">Unable to load data.</td></tr>`;
      toast(err.message || 'Unable to load transactions.', 'error');
    }
  }

  function renderTable(rows) {
    const tbody = document.getElementById('txBody');
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="9"><div class="empty-state"><i class="bi bi-inbox"></i>No transactions found.</div></td></tr>`;
      return;
    }
    tbody.innerHTML = rows.map(t => `
      <tr>
        <td class="mono text-muted">${t.TransactionID}</td>
        <td>${formatDate(t.Date)}</td>
        <td><span class="badge badge-${t.Type.toLowerCase()}">${t.Type}</span></td>
        <td>${escapeHtml(t.Category)}</td>
        <td>${escapeHtml(t.Description) || '—'}</td>
        <td class="amount-${t.Type.toLowerCase()}">${t.Type === 'EXPENSE' ? '-' : '+'}${formatMoney(t.Amount)}</td>
        <td>${escapeHtml(t.PaymentMethod) || '—'}</td>
        <td>${escapeHtml(t.CreatedBy)}</td>
        <td class="row-actions">
          <button class="icon-action" title="Edit" onclick='openEdit(${JSON.stringify(t).replace(/'/g, "&#39;")})'><i class="bi bi-pencil"></i></button>
          <button class="icon-action danger" title="Delete" onclick="deleteRow('${t.TransactionID}')"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`).join('');
  }

  let editingType = 'INCOME';
  window.openEdit = function (t) {
    editingType = t.Type;
    document.getElementById('eId').value = t.TransactionID;
    document.getElementById('editModalType').textContent = t.Type + ' — ' + t.TransactionID;
    document.getElementById('eDate').value = formatDate(t.Date);
    document.getElementById('eCategory').innerHTML = allCategories.filter(c => c.Type === t.Type)
      .map(c => `<option value="${escapeHtml(c.CategoryName)}" ${c.CategoryName === t.Category ? 'selected' : ''}>${escapeHtml(c.CategoryName)}</option>`).join('');
    document.getElementById('eAmount').value = t.Amount;
    document.getElementById('ePayment').value = t.PaymentMethod || 'Cash';
    document.getElementById('eDescription').value = t.Description || '';
    document.getElementById('eReference').value = t.Reference || '';
    document.getElementById('eNote').value = t.Note || '';
    document.getElementById('editModal').classList.add('show');
  };
  function closeModal() { document.getElementById('editModal').classList.remove('show'); }

  async function onSaveEdit(e) {
    e.preventDefault();
    const amount = document.getElementById('eAmount').value;
    if (!amount || Number(amount) <= 0) { toast('Please enter a valid amount greater than 0.', 'warning'); return; }
    const payload = {
      transactionId: document.getElementById('eId').value,
      date: document.getElementById('eDate').value,
      category: document.getElementById('eCategory').value,
      amount: amount,
      description: document.getElementById('eDescription').value.trim(),
      paymentMethod: document.getElementById('ePayment').value,
      reference: document.getElementById('eReference').value.trim(),
      note: document.getElementById('eNote').value.trim()
    };
    const btn = document.getElementById('editSaveBtn');
    await withButtonLoading(btn, 'Saving...', async () => {
      try {
        await apiCall('updateTransaction', payload);
        toast('Transaction updated successfully.', 'success');
        closeModal();
        await loadList();
      } catch (err) { toast(err.message || 'Unable to update transaction.', 'error'); }
    });
  }

  window.deleteRow = async function (id) {
    const ok = await confirmDialog('Are you sure you want to delete this transaction? This cannot be undone.', 'Delete Transaction');
    if (!ok) return;
    try {
      await apiCall('deleteTransaction', { transactionId: id });
      toast('Transaction deleted successfully.', 'success');
      await loadList();
    } catch (err) { toast(err.message || 'Unable to delete transaction.', 'error'); }
  };

  function renderPagination(total, page, size) {
    const totalPages = Math.max(1, Math.ceil(total / size));
    const el = document.getElementById('pagination');
    const sizeOptions = CONFIG.PAGE_SIZES.map(s => `<option value="${s}" ${s === size ? 'selected' : ''}>${s}/page</option>`).join('');
    let pages = '';
    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) {
        pages += `<button class="${i === page ? 'active' : ''}" data-page="${i}">${i}</button>`;
      } else if (pages.slice(-3) !== '...') {
        pages += `<span style="padding:0 4px;color:var(--text-faint)">...</span>`;
      }
    }
    el.innerHTML = `
      <div class="text-muted" style="font-size:13px;">${total} record(s) &nbsp; <select id="pageSizeSelect" style="padding:4px 8px;border-radius:6px;">${sizeOptions}</select></div>
      <div class="pages">
        <button ${page <= 1 ? 'disabled' : ''} data-page="${page - 1}">Prev</button>
        ${pages}
        <button ${page >= totalPages ? 'disabled' : ''} data-page="${page + 1}">Next</button>
      </div>`;
    el.querySelectorAll('button[data-page]').forEach(btn => btn.addEventListener('click', () => { currentPage = parseInt(btn.dataset.page, 10); loadList(); }));
    document.getElementById('pageSizeSelect').addEventListener('change', (e) => { pageSize = parseInt(e.target.value, 10); currentPage = 1; loadList(); });
  }

  async function exportCsv() {
    try {
      const data = await apiCall('getTransactions', Object.assign(currentFilters(), { page: 1, pageSize: 100000 }), true);
      const headers = ['TransactionID', 'Date', 'Type', 'Category', 'Description', 'Amount', 'PaymentMethod', 'Reference', 'Note', 'CreatedBy'];
      const csvRows = [headers.join(',')];
      data.transactions.forEach(r => {
        csvRows.push(headers.map(h => `"${String(r[h] === undefined || r[h] === null ? '' : r[h]).replace(/"/g, '""')}"`).join(','));
      });
      const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'transactions-export.csv'; a.click();
      URL.revokeObjectURL(url);
      toast('Export ready. Check your downloads.', 'success');
    } catch (err) { toast(err.message || 'Unable to export data.', 'error'); }
  }
})();
