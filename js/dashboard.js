/**
 * dashboard.js
 */
(async function () {
  if (!requireLogin()) return;
  renderShell('dashboard.html', 'Dashboard');

  let data;
  try {
    data = await apiCall('getDashboard', {});
  } catch (err) {
    toast(err.message || 'Unable to load dashboard.', 'error');
    return;
  }

  document.getElementById('statIncome').textContent = formatMoney(data.totalIncome);
  document.getElementById('statExpense').textContent = formatMoney(data.totalExpense);
  document.getElementById('statBalance').textContent = formatMoney(data.balance);
  document.getElementById('statCount').textContent = data.transactionCount;

  // Recent transactions
  const tbody = document.getElementById('recentBody');
  if (!data.recentTransactions.length) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="bi bi-inbox"></i>No transactions yet.</div></td></tr>`;
  } else {
    tbody.innerHTML = data.recentTransactions.map(t => `
      <tr>
        <td>${formatDate(t.Date)}</td>
        <td><span class="badge badge-${t.Type.toLowerCase()}">${t.Type}</span></td>
        <td>${escapeHtml(t.Category)}</td>
        <td>${escapeHtml(t.Description) || '—'}</td>
        <td class="amount-${t.Type.toLowerCase()}">${t.Type === 'EXPENSE' ? '-' : '+'}${formatMoney(t.Amount)}</td>
        <td>${escapeHtml(t.CreatedBy)}</td>
      </tr>`).join('');
  }

  const theme = document.documentElement.getAttribute('data-theme');
  const gridColor = theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
  const textColor = theme === 'dark' ? '#9FB0AA' : '#57655F';
  Chart.defaults.font.family = "'Inter', sans-serif";
  Chart.defaults.color = textColor;

  const months = data.monthlyChart.map(m => monthLabel(m.month));

  new Chart(document.getElementById('trendChart'), {
    type: 'bar',
    data: {
      labels: months,
      datasets: [
        { label: 'Income', data: data.monthlyChart.map(m => m.income), backgroundColor: '#1F8A5F', borderRadius: 5 },
        { label: 'Expense', data: data.monthlyChart.map(m => m.expense), backgroundColor: '#C2493B', borderRadius: 5 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: { x: { grid: { display: false } }, y: { grid: { color: gridColor }, beginAtZero: true } },
      plugins: { legend: { position: 'bottom' } }
    }
  });

  makeDoughnut('expenseChart', data.expenseByCategory, ['#C2493B', '#C98A2C', '#8B968F', '#57655F', '#E1A692', '#D9C08E', '#A6604F', '#75857D']);
  makeDoughnut('incomeChart', data.incomeByCategory, ['#1F8A5F', '#5FAE86', '#8FC7A8', '#C98A2C', '#57655F', '#8B968F']);

  new Chart(document.getElementById('compareChart'), {
    type: 'bar',
    data: {
      labels: ['Income', 'Expense', 'Balance'],
      datasets: [
        { label: 'Last Month', data: [data.previousMonth.income, data.previousMonth.expense, data.previousMonth.balance], backgroundColor: '#C6CFC9', borderRadius: 5 },
        { label: 'This Month', data: [data.currentMonth.income, data.currentMonth.expense, data.currentMonth.balance], backgroundColor: '#1F8A5F', borderRadius: 5 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { y: { grid: { color: gridColor } }, x: { grid: { display: false } } } }
  });

  function makeDoughnut(canvasId, obj, colors) {
    const labels = Object.keys(obj);
    const values = Object.values(obj);
    new Chart(document.getElementById(canvasId), {
      type: 'doughnut',
      data: { labels: labels.length ? labels : ['No data'], datasets: [{ data: labels.length ? values : [1], backgroundColor: labels.length ? colors : ['#E1E5DE'], borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, padding: 12 } } } }
    });
  }

  function monthLabel(ym) {
    const [y, m] = ym.split('-');
    const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return names[parseInt(m, 10) - 1] + ' ' + y;
  }
})();
