/**
 * reports.js
 */
(async function () {
  if (!requireLogin()) return;
  renderShell('reports.html', 'Reports');

  let currentRange = 'thisMonth';
  let charts = [];
  let lastData = null;

  document.querySelectorAll('#rangeTabs button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#rangeTabs button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentRange = btn.dataset.range;
      document.getElementById('customRangeRow').style.display = currentRange === 'custom' ? 'flex' : 'none';
      if (currentRange !== 'custom') loadReport();
    });
  });
  document.getElementById('applyCustomBtn').addEventListener('click', loadReport);
  document.getElementById('exportBtn').addEventListener('click', exportCsv);
  document.getElementById('printBtn').addEventListener('click', () => window.print());

  await loadReport();

  async function loadReport() {
    try {
      const data = await apiCall('getReports', {
        range: currentRange,
        dateFrom: document.getElementById('customFrom').value,
        dateTo: document.getElementById('customTo').value
      });
      lastData = data;
      render(data);
    } catch (err) { toast(err.message || 'Unable to load report.', 'error'); }
  }

  function render(data) {
    document.getElementById('rIncome').textContent = formatMoney(data.totalIncome);
    document.getElementById('rExpense').textContent = formatMoney(data.totalExpense);
    document.getElementById('rBalance').textContent = formatMoney(data.balance);
    document.getElementById('rCount').textContent = data.transactionCount;

    const tbody = document.getElementById('reportBody');
    if (!data.transactions.length) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><i class="bi bi-inbox"></i>No transactions in this range.</div></td></tr>`;
    } else {
      tbody.innerHTML = data.transactions.map(t => `
        <tr>
          <td>${formatDate(t.Date)}</td>
          <td><span class="badge badge-${t.Type.toLowerCase()}">${t.Type}</span></td>
          <td>${escapeHtml(t.Category)}</td>
          <td>${escapeHtml(t.Description) || '—'}</td>
          <td class="amount-${t.Type.toLowerCase()}">${t.Type === 'EXPENSE' ? '-' : '+'}${formatMoney(t.Amount)}</td>
        </tr>`).join('');
    }

    charts.forEach(c => c.destroy());
    charts = [];
    charts.push(doughnut('incomeCatChart', data.incomeByCategory, ['#1F8A5F', '#5FAE86', '#8FC7A8', '#C98A2C', '#57655F']));
    charts.push(doughnut('expenseCatChart', data.expenseByCategory, ['#C2493B', '#C98A2C', '#8B968F', '#E1A692', '#75857D']));

    const labels = data.monthlyTrend.map(m => m.month);
    charts.push(new Chart(document.getElementById('trendChart'), {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Income', data: data.monthlyTrend.map(m => m.income), borderColor: '#1F8A5F', backgroundColor: 'rgba(31,138,95,0.12)', fill: true, tension: 0.3 },
          { label: 'Expense', data: data.monthlyTrend.map(m => m.expense), borderColor: '#C2493B', backgroundColor: 'rgba(194,73,59,0.12)', fill: true, tension: 0.3 },
          { label: 'Balance', data: data.monthlyTrend.map(m => m.balance), borderColor: '#C98A2C', borderDash: [5, 4], fill: false, tension: 0.3 }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    }));
  }

  function doughnut(id, obj, colors) {
    const labels = Object.keys(obj), values = Object.values(obj);
    return new Chart(document.getElementById(id), {
      type: 'doughnut',
      data: { labels: labels.length ? labels : ['No data'], datasets: [{ data: labels.length ? values : [1], backgroundColor: labels.length ? colors : ['#E1E5DE'], borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } } }
    });
  }

  function exportCsv() {
    if (!lastData) return;
    const headers = ['Date', 'Type', 'Category', 'Description', 'Amount'];
    const rows = [headers.join(',')];
    lastData.transactions.forEach(t => rows.push([t.Date, t.Type, t.Category, t.Description, t.Amount].map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(',')));
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'report-' + lastData.range.from + '_to_' + lastData.range.to + '.csv'; a.click();
    URL.revokeObjectURL(url);
    toast('Report exported. Check your downloads.', 'success');
  }
})();
