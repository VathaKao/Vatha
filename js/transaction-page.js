/**
 * transaction-page.js
 * Powers both income.html and expenses.html. TX_TYPE ('INCOME' | 'EXPENSE')
 * is set inline on each page before this script loads.
 */
(async function () {
  if (!requireLogin()) return;
  const pageFile = TX_TYPE === 'INCOME' ? 'income.html' : 'expenses.html';
  renderShell(pageFile, TX_TYPE === 'INCOME' ? 'Income' : 'Expenses');

  let currentPage = 1;
  let pageSize = 10;
  let categories = [];

  document.getElementById('fDate').valueAsDate = new Date();

  await loadCategories();
  await loadList();

  document.getElementById('txForm').addEventListener('submit', onSubmit);
  document.getElementById('cancelEditBtn').addEventListener('click', resetForm);
  document.getElementById('searchBtn').addEventListener('click', () => { currentPage = 1; loadList(); });
  document.getElementById('resetBtn').addEventListener('click', () => {
    document.getElementById('fltKeyword').value = '';
    document.getElementById('fltFrom').value = '';
    document.getElementById('fltTo').value = '';
    document.getElementById('fltCategory').value = '';
    currentPage = 1; loadList();
  });
  document.getElementById('exportBtn').addEventListener('click', exportCsv);
  document.getElementById('fltKeyword').addEventListener('keydown', e => { if (e.key === 'Enter') { currentPage = 1; loadList(); } });

  async function loadCategories() {
    try {
      categories = await apiCall('getCategories', { type: TX_TYPE, activeOnly: true }, true);
      const opts = categories.map(c => `<option value="${escapeHtml(c.CategoryName)}">${escapeHtml(c.CategoryName)}</option>`).join('');
      document.getElementById('fCategory').innerHTML = opts || '<option value="">No categories yet</option>';
      document.getElementById('fltCategory').innerHTML = '<option value="">All Categories</option>' + opts;
    } catch (err) { toast(err.message || 'Unable to load categories.', 'error'); }
  }

  async function onSubmit(e) {
    e.preventDefault();
    const amount = document.getElementById('fAmount').value;
    if (!amount || Number(amount) <= 0) { toast('Please enter a valid amount greater than 0.', 'warning'); return; }
    const editId = document.getElementById('fEditId').value;
    const payload = {
      type: TX_TYPE,
      date: document.getElementById('fDate').value,
      category: document.getElementById('fCategory').value,
      amount: amount,
      description: document.getElementById('fDescription').value.trim(),
      paymentMethod: document.getElementById('fPayment').value,
      reference: document.getElementById('fReference').value.trim(),
      note: document.getElementById('fNote').value.trim()
    };
    if (!payload.date || !payload.category) { toast('Please complete all required fields.', 'warning'); return; }

    const btn = document.getElementById('submitBtn');
    await withButtonLoading(btn, editId ? 'Saving...' : 'Adding...', async () => {
      try {
        if (editId) {
          payload.transactionId = editId;
          await apiCall('updateTransaction', payload);
          toast((TX_TYPE === 'INCOME' ? 'Income' : 'Expense') + ' updated successfully.', 'success');
        } else {
          await apiCall('addTransaction', payload);
          toast((TX_TYPE === 'INCOME' ? 'Income' : 'Expense') + ' added successfully.', 'success');
        }
        resetForm();
        currentPage = 1;
        await loadList();
      } catch (err) {
        toast(err.message || 'Unable to save transaction.', 'error');
      }
    });
  }

  function resetForm() {
    document.getElementById('txForm').reset();
    document.getElementById('fDate').valueAsDate = new Date();
    document.getElementById('fEditId').value = '';
    document.getElementById('submitBtn').innerHTML = `<i class="bi bi-plus-circle"></i> Add ${TX_TYPE === 'INCOME' ? 'Income' : 'Expense'}`;
    document.getElementById('cancelEditBtn').style.display = 'none';
  }

  async function loadList() {
    const tbody = document.getElementById('txBody');
    tbody.innerHTML = `<tr><td colspan="6" class="text-muted">Loading...</td></tr>`;
    try {
      const data = await apiCall('getTransactions', {
        type: TX_TYPE,
        keyword: document.getElementById('fltKeyword').value.trim(),
        dateFrom: document.getElementById('fltFrom').value,
        dateTo: document.getElementById('fltTo').value,
        category: document.getElementById('fltCategory').value,
        page: currentPage, pageSize: pageSize
      });
      renderTable(data.transactions);
      renderPagination(data.total, data.page, data.pageSize);
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-muted">Unable to load data.</td></tr>`;
      toast(err.message || 'Unable to load transactions.', 'error');
    }
  }

  function renderTable(rows) {
    const tbody = document.getElementById('txBody');
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="bi bi-inbox"></i>No records found.</div></td></tr>`;
      return;
    }
    tbody.innerHTML = rows.map(t => `
      <tr>
        <td>${formatDate(t.Date)}</td>
        <td>${escapeHtml(t.Category)}</td>
        <td>${escapeHtml(t.Description) || '—'}</td>
        <td>${escapeHtml(t.PaymentMethod) || '—'}</td>
        <td class="amount-${TX_TYPE.toLowerCase()}">${formatMoney(t.Amount)}</td>
        <td class="row-actions">
          <button class="icon-action" title="Edit" onclick='editRow(${JSON.stringify(t).replace(/'/g, "&#39;")})'><i class="bi bi-pencil"></i></button>
          <button class="icon-action danger" title="Delete" onclick="deleteRow('${t.TransactionID}')"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`).join('');
  }

  window.editRow = function (t) {
    document.getElementById('fEditId').value = t.TransactionID;
    document.getElementById('fDate').value = formatDate(t.Date);
    document.getElementById('fCategory').value = t.Category;
    document.getElementById('fAmount').value = t.Amount;
    document.getElementById('fPayment').value = t.PaymentMethod || 'Cash';
    document.getElementById('fDescription').value = t.Description || '';
    document.getElementById('fReference').value = t.Reference || '';
    document.getElementById('fNote').value = t.Note || '';
    document.getElementById('submitBtn').innerHTML = `<i class="bi bi-check2"></i> Save Changes`;
    document.getElementById('cancelEditBtn').style.display = 'inline-flex';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.deleteRow = async function (id) {
    const ok = await confirmDialog('Are you sure you want to delete this transaction? This cannot be undone.', 'Delete Transaction');
    if (!ok) return;
    try {
      await apiCall('deleteTransaction', { transactionId: id });
      toast('Transaction deleted successfully.', 'success');
      await loadList();
    } catch (err) {
      toast(err.message || 'Unable to delete transaction.', 'error');
    }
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
      const data = await apiCall('getTransactions', {
        type: TX_TYPE,
        keyword: document.getElementById('fltKeyword').value.trim(),
        dateFrom: document.getElementById('fltFrom').value,
        dateTo: document.getElementById('fltTo').value,
        category: document.getElementById('fltCategory').value,
        page: 1, pageSize: 100000
      }, true);
      downloadCsv(data.transactions, TX_TYPE.toLowerCase() + '-export.csv');
      toast('Export ready. Check your downloads.', 'success');
    } catch (err) {
      toast(err.message || 'Unable to export data.', 'error');
    }
  }

  function downloadCsv(rows, filename) {
    const headers = ['Date', 'Category', 'Description', 'Amount', 'PaymentMethod', 'Reference', 'Note'];
    const csvRows = [headers.join(',')];
    rows.forEach(r => {
      const line = [r.Date, r.Category, r.Description, r.Amount, r.PaymentMethod, r.Reference, r.Note]
        .map(v => `"${String(v === undefined || v === null ? '' : v).replace(/"/g, '""')}"`).join(',');
      csvRows.push(line);
    });
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }
})();
