/**
 * Data.gs
 * Transactions, categories, admin user management, dashboard, reports,
 * activity logs, and settings.
 */

// ============ TRANSACTIONS ============

function action_addTransaction_(p, authUser) {
  const type = sanitizeStr_(p.type).toUpperCase();
  if (type !== 'INCOME' && type !== 'EXPENSE') throw new ApiError_('Invalid transaction type.', 'VALIDATION');
  if (!isValidAmount_(p.amount)) throw new ApiError_('Amount must be a number greater than 0.', 'VALIDATION');
  if (!p.date) throw new ApiError_('Please provide a date.', 'VALIDATION');
  if (!sanitizeStr_(p.category)) throw new ApiError_('Please choose a category.', 'VALIDATION');

  const txId = genId_('TXN');
  const now = nowStr_();
  getSheet_(SHEET_NAMES.TRANSACTIONS).appendRow([
    txId, authUser.UserID, type, sanitizeStr_(p.date), sanitizeStr_(p.category),
    sanitizeStr_(p.description), Number(p.amount), sanitizeStr_(p.paymentMethod),
    sanitizeStr_(p.reference), sanitizeStr_(p.note), now, now, authUser.Username
  ]);
  logActivity_(authUser, 'ADD_TRANSACTION', type === 'INCOME' ? 'INCOME' : 'EXPENSE',
    authUser.Username + ' added ' + type.toLowerCase() + ' ' + txId + ' for ' + p.amount);
  return successResponse_('Transaction added successfully.', { transactionId: txId });
}

function action_updateTransaction_(p, authUser) {
  const id = sanitizeStr_(p.transactionId);
  const tx = findRowById_(SHEET_NAMES.TRANSACTIONS, 'TransactionID', id);
  if (!tx) throw new ApiError_('Transaction not found.', 'NOT_FOUND');
  if (authUser.Role !== 'ADMIN' && String(tx.UserID) !== String(authUser.UserID)) {
    throw new ApiError_('You do not have permission to edit this transaction.', 'FORBIDDEN');
  }
  if (p.amount !== undefined && !isValidAmount_(p.amount)) throw new ApiError_('Amount must be a number greater than 0.', 'VALIDATION');

  const updates = { UpdatedAt: nowStr_() };
  if (p.date !== undefined) updates.Date = sanitizeStr_(p.date);
  if (p.category !== undefined) updates.Category = sanitizeStr_(p.category);
  if (p.description !== undefined) updates.Description = sanitizeStr_(p.description);
  if (p.amount !== undefined) updates.Amount = Number(p.amount);
  if (p.paymentMethod !== undefined) updates.PaymentMethod = sanitizeStr_(p.paymentMethod);
  if (p.reference !== undefined) updates.Reference = sanitizeStr_(p.reference);
  if (p.note !== undefined) updates.Note = sanitizeStr_(p.note);

  updateRowById_(SHEET_NAMES.TRANSACTIONS, 'TransactionID', id, updates);
  logActivity_(authUser, 'UPDATE_TRANSACTION', tx.Type === 'INCOME' ? 'INCOME' : 'EXPENSE',
    authUser.Username + ' updated transaction ' + id);
  return successResponse_('Transaction updated successfully.');
}

function action_deleteTransaction_(p, authUser) {
  const id = sanitizeStr_(p.transactionId);
  const tx = findRowById_(SHEET_NAMES.TRANSACTIONS, 'TransactionID', id);
  if (!tx) throw new ApiError_('Transaction not found.', 'NOT_FOUND');
  if (authUser.Role !== 'ADMIN' && String(tx.UserID) !== String(authUser.UserID)) {
    throw new ApiError_('You do not have permission to delete this transaction.', 'FORBIDDEN');
  }
  deleteRowById_(SHEET_NAMES.TRANSACTIONS, 'TransactionID', id);
  logActivity_(authUser, 'DELETE_TRANSACTION', tx.Type === 'INCOME' ? 'INCOME' : 'EXPENSE',
    authUser.Username + ' deleted transaction ' + id);
  return successResponse_('Transaction deleted successfully.');
}

/**
 * Returns a filtered, paginated list of transactions.
 * Non-admin users only ever see their own transactions (enforced server-side).
 */
function action_getTransactions_(p, authUser) {
  var rows = sheetToObjects_(SHEET_NAMES.TRANSACTIONS);

  if (authUser.Role !== 'ADMIN') {
    rows = rows.filter(function (r) { return String(r.UserID) === String(authUser.UserID); });
  } else if (p.userId) {
    rows = rows.filter(function (r) { return String(r.UserID) === String(p.userId); });
  }

  if (p.keyword) {
    const kw = String(p.keyword).toLowerCase();
    rows = rows.filter(function (r) {
      return String(r.Description).toLowerCase().indexOf(kw) !== -1 ||
        String(r.Category).toLowerCase().indexOf(kw) !== -1 ||
        String(r.Reference).toLowerCase().indexOf(kw) !== -1;
    });
  }
  if (p.type) rows = rows.filter(function (r) { return r.Type === p.type; });
  if (p.category) rows = rows.filter(function (r) { return r.Category === p.category; });
  if (p.paymentMethod) rows = rows.filter(function (r) { return r.PaymentMethod === p.paymentMethod; });
  if (p.dateFrom) rows = rows.filter(function (r) { return String(r.Date) >= p.dateFrom; });
  if (p.dateTo) rows = rows.filter(function (r) { return String(r.Date) <= p.dateTo; });

  rows.sort(function (a, b) { return String(b.Date).localeCompare(String(a.Date)) || String(b.CreatedAt).localeCompare(String(a.CreatedAt)); });

  const total = rows.length;
  const page = Math.max(1, parseInt(p.page, 10) || 1);
  const pageSize = Math.max(1, parseInt(p.pageSize, 10) || 10);
  const start = (page - 1) * pageSize;
  const pageRows = rows.slice(start, start + pageSize).map(cleanTx_);

  return successResponse_('OK', { transactions: pageRows, total: total, page: page, pageSize: pageSize });
}

function cleanTx_(r) {
  return {
    TransactionID: r.TransactionID, UserID: r.UserID, Type: r.Type, Date: r.Date,
    Category: r.Category, Description: r.Description, Amount: r.Amount,
    PaymentMethod: r.PaymentMethod, Reference: r.Reference, Note: r.Note,
    CreatedAt: r.CreatedAt, UpdatedAt: r.UpdatedAt, CreatedBy: r.CreatedBy
  };
}

// ============ CATEGORIES ============

function action_getCategories_(p, authUser) {
  var rows = sheetToObjects_(SHEET_NAMES.CATEGORIES);
  if (p.type) rows = rows.filter(function (r) { return r.Type === p.type; });
  if (p.activeOnly) rows = rows.filter(function (r) { return r.Status === 'ACTIVE'; });
  return successResponse_('OK', rows.map(function (r) {
    return { CategoryID: r.CategoryID, CategoryName: r.CategoryName, Type: r.Type, Description: r.Description, Status: r.Status, CreatedAt: r.CreatedAt, UpdatedAt: r.UpdatedAt };
  }));
}

function action_addCategory_(p, authUser) {
  const name = sanitizeStr_(p.categoryName);
  const type = sanitizeStr_(p.type).toUpperCase();
  if (!name) throw new ApiError_('Category name is required.', 'VALIDATION');
  if (type !== 'INCOME' && type !== 'EXPENSE') throw new ApiError_('Invalid category type.', 'VALIDATION');

  const catId = genId_('CAT');
  const now = nowStr_();
  getSheet_(SHEET_NAMES.CATEGORIES).appendRow([catId, name, type, sanitizeStr_(p.description), 'ACTIVE', now, now]);
  logActivity_(authUser, 'ADD_CATEGORY', 'CATEGORY', authUser.Username + ' added category ' + name);
  return successResponse_('Category added successfully.', { categoryId: catId });
}

function action_updateCategory_(p, authUser) {
  const id = sanitizeStr_(p.categoryId);
  const cat = findRowById_(SHEET_NAMES.CATEGORIES, 'CategoryID', id);
  if (!cat) throw new ApiError_('Category not found.', 'NOT_FOUND');
  const updates = { UpdatedAt: nowStr_() };
  if (p.categoryName !== undefined) updates.CategoryName = sanitizeStr_(p.categoryName);
  if (p.description !== undefined) updates.Description = sanitizeStr_(p.description);
  if (p.status !== undefined) updates.Status = sanitizeStr_(p.status).toUpperCase();
  updateRowById_(SHEET_NAMES.CATEGORIES, 'CategoryID', id, updates);
  logActivity_(authUser, 'UPDATE_CATEGORY', 'CATEGORY', authUser.Username + ' updated category ' + id);
  return successResponse_('Category updated successfully.');
}

function action_deleteCategory_(p, authUser) {
  const id = sanitizeStr_(p.categoryId);
  const cat = findRowById_(SHEET_NAMES.CATEGORIES, 'CategoryID', id);
  if (!cat) throw new ApiError_('Category not found.', 'NOT_FOUND');
  const inUse = sheetToObjects_(SHEET_NAMES.TRANSACTIONS).some(function (t) { return t.Category === cat.CategoryName; });
  if (inUse) {
    // Safe soft-delete instead of hard delete when the category is referenced by transactions.
    updateRowById_(SHEET_NAMES.CATEGORIES, 'CategoryID', id, { Status: 'INACTIVE', UpdatedAt: nowStr_() });
    logActivity_(authUser, 'DELETE_CATEGORY', 'CATEGORY', authUser.Username + ' deactivated in-use category ' + id);
    return successResponse_('Category is used by existing transactions, so it was deactivated instead of deleted.');
  }
  deleteRowById_(SHEET_NAMES.CATEGORIES, 'CategoryID', id);
  logActivity_(authUser, 'DELETE_CATEGORY', 'CATEGORY', authUser.Username + ' deleted category ' + id);
  return successResponse_('Category deleted successfully.');
}

// ============ ADMIN: USER MANAGEMENT ============

function action_getUsers_(p, authUser) {
  const rows = sheetToObjects_(SHEET_NAMES.USERS);
  return successResponse_('OK', rows.map(publicUser_));
}

function action_addUser_(p, authUser) {
  const fullName = sanitizeStr_(p.fullName);
  const username = sanitizeStr_(p.username).toLowerCase();
  const email = sanitizeStr_(p.email).toLowerCase();
  const password = String(p.password || '');
  const role = (sanitizeStr_(p.role).toUpperCase() === 'ADMIN') ? 'ADMIN' : 'USER';
  if (!fullName || !username || !email || !password) throw new ApiError_('Please complete all required fields.', 'VALIDATION');
  if (!isValidEmail_(email)) throw new ApiError_('Please enter a valid email address.', 'VALIDATION');
  if (password.length < 8) throw new ApiError_('Password must be at least 8 characters.', 'VALIDATION');

  const users = sheetToObjects_(SHEET_NAMES.USERS);
  if (users.some(function (u) { return String(u.Username).toLowerCase() === username; })) throw new ApiError_('This username is already taken.', 'VALIDATION');
  if (users.some(function (u) { return String(u.Email).toLowerCase() === email; })) throw new ApiError_('This email is already registered.', 'VALIDATION');

  const userId = genId_('USR');
  const now = nowStr_();
  getSheet_(SHEET_NAMES.USERS).appendRow([userId, fullName, username, email, sanitizeStr_(p.phone), makePasswordHash_(password), role, 'ACTIVE', now, now, '']);
  logActivity_(authUser, 'CREATE_USER', 'USERS', authUser.Username + ' created user ' + username);
  return successResponse_('User created successfully.', { userId: userId });
}

function action_updateUser_(p, authUser) {
  const id = sanitizeStr_(p.userId);
  const user = findRowById_(SHEET_NAMES.USERS, 'UserID', id);
  if (!user) throw new ApiError_('User not found.', 'NOT_FOUND');
  const updates = { UpdatedAt: nowStr_() };
  if (p.fullName !== undefined) updates.FullName = sanitizeStr_(p.fullName);
  if (p.phone !== undefined) updates.Phone = sanitizeStr_(p.phone);
  if (p.email !== undefined) {
    const email = sanitizeStr_(p.email).toLowerCase();
    if (!isValidEmail_(email)) throw new ApiError_('Please enter a valid email address.', 'VALIDATION');
    updates.Email = email;
  }
  if (p.role !== undefined) updates.Role = (sanitizeStr_(p.role).toUpperCase() === 'ADMIN') ? 'ADMIN' : 'USER';
  updateRowById_(SHEET_NAMES.USERS, 'UserID', id, updates);
  logActivity_(authUser, 'UPDATE_USER', 'USERS', authUser.Username + ' updated user ' + id);
  return successResponse_('User updated successfully.');
}

function action_updateUserStatus_(p, authUser) {
  const id = sanitizeStr_(p.userId);
  const status = sanitizeStr_(p.status).toUpperCase() === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE';
  const user = findRowById_(SHEET_NAMES.USERS, 'UserID', id);
  if (!user) throw new ApiError_('User not found.', 'NOT_FOUND');
  if (String(id) === String(authUser.UserID) && status === 'INACTIVE') {
    throw new ApiError_('You cannot deactivate your own account.', 'VALIDATION');
  }
  updateRowById_(SHEET_NAMES.USERS, 'UserID', id, { Status: status, UpdatedAt: nowStr_() });
  logActivity_(authUser, 'UPDATE_USER_STATUS', 'USERS', authUser.Username + ' set user ' + id + ' to ' + status);
  return successResponse_('User status updated.');
}

function action_resetUserPassword_(p, authUser) {
  const id = sanitizeStr_(p.userId);
  const user = findRowById_(SHEET_NAMES.USERS, 'UserID', id);
  if (!user) throw new ApiError_('User not found.', 'NOT_FOUND');
  const newPassword = String(p.newPassword || '');
  if (newPassword.length < 8) throw new ApiError_('New password must be at least 8 characters.', 'VALIDATION');
  updateRowById_(SHEET_NAMES.USERS, 'UserID', id, { PasswordHash: makePasswordHash_(newPassword), UpdatedAt: nowStr_() });
  logActivity_(authUser, 'RESET_PASSWORD', 'USERS', authUser.Username + ' reset password for user ' + id);
  return successResponse_('Password reset successfully.');
}

function action_deleteUser_(p, authUser) {
  const id = sanitizeStr_(p.userId);
  if (String(id) === String(authUser.UserID)) throw new ApiError_('You cannot delete your own account.', 'VALIDATION');
  const user = findRowById_(SHEET_NAMES.USERS, 'UserID', id);
  if (!user) throw new ApiError_('User not found.', 'NOT_FOUND');
  deleteRowById_(SHEET_NAMES.USERS, 'UserID', id);
  logActivity_(authUser, 'DELETE_USER', 'USERS', authUser.Username + ' deleted user ' + id);
  return successResponse_('User deleted successfully.');
}

// ============ DASHBOARD ============

function action_getDashboard_(p, authUser) {
  var rows = sheetToObjects_(SHEET_NAMES.TRANSACTIONS);
  if (authUser.Role !== 'ADMIN') rows = rows.filter(function (r) { return String(r.UserID) === String(authUser.UserID); });

  var totalIncome = 0, totalExpense = 0;
  const monthly = {}; // { 'YYYY-MM': {income, expense} }
  const expenseByCat = {}, incomeByCat = {};
  const now = new Date();
  const thisMonthKey = Utilities.formatDate(now, Session.getScriptTimeZone() || 'Etc/UTC', 'yyyy-MM');
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthKey = Utilities.formatDate(prevMonthDate, Session.getScriptTimeZone() || 'Etc/UTC', 'yyyy-MM');
  var curMonthIncome = 0, curMonthExpense = 0, prevMonthIncome = 0, prevMonthExpense = 0;

  rows.forEach(function (r) {
    const amt = Number(r.Amount) || 0;
    const monthKey = String(r.Date).slice(0, 7);
    if (!monthly[monthKey]) monthly[monthKey] = { income: 0, expense: 0 };
    if (r.Type === 'INCOME') {
      totalIncome += amt;
      monthly[monthKey].income += amt;
      incomeByCat[r.Category] = (incomeByCat[r.Category] || 0) + amt;
      if (monthKey === thisMonthKey) curMonthIncome += amt;
      if (monthKey === prevMonthKey) prevMonthIncome += amt;
    } else {
      totalExpense += amt;
      monthly[monthKey].expense += amt;
      expenseByCat[r.Category] = (expenseByCat[r.Category] || 0) + amt;
      if (monthKey === thisMonthKey) curMonthExpense += amt;
      if (monthKey === prevMonthKey) prevMonthExpense += amt;
    }
  });

  const monthKeys = Object.keys(monthly).sort();
  const monthlyChart = monthKeys.map(function (k) { return { month: k, income: monthly[k].income, expense: monthly[k].expense }; });

  const recent = rows.slice().sort(function (a, b) {
    return String(b.Date).localeCompare(String(a.Date)) || String(b.CreatedAt).localeCompare(String(a.CreatedAt));
  }).slice(0, 10).map(cleanTx_);

  return successResponse_('OK', {
    totalIncome: totalIncome, totalExpense: totalExpense, balance: totalIncome - totalExpense,
    transactionCount: rows.length,
    currentMonth: { income: curMonthIncome, expense: curMonthExpense, balance: curMonthIncome - curMonthExpense },
    previousMonth: { income: prevMonthIncome, expense: prevMonthExpense, balance: prevMonthIncome - prevMonthExpense },
    monthlyChart: monthlyChart,
    expenseByCategory: expenseByCat,
    incomeByCategory: incomeByCat,
    recentTransactions: recent
  });
}

// ============ REPORTS ============

function action_getReports_(p, authUser) {
  var rows = sheetToObjects_(SHEET_NAMES.TRANSACTIONS);
  if (authUser.Role !== 'ADMIN') rows = rows.filter(function (r) { return String(r.UserID) === String(authUser.UserID); });

  const range = computeDateRange_(p.range, p.dateFrom, p.dateTo);
  rows = rows.filter(function (r) { return String(r.Date) >= range.from && String(r.Date) <= range.to; });

  var totalIncome = 0, totalExpense = 0;
  const expenseByCat = {}, incomeByCat = {}, monthly = {};
  rows.forEach(function (r) {
    const amt = Number(r.Amount) || 0;
    const monthKey = String(r.Date).slice(0, 7);
    if (!monthly[monthKey]) monthly[monthKey] = { income: 0, expense: 0 };
    if (r.Type === 'INCOME') { totalIncome += amt; incomeByCat[r.Category] = (incomeByCat[r.Category] || 0) + amt; monthly[monthKey].income += amt; }
    else { totalExpense += amt; expenseByCat[r.Category] = (expenseByCat[r.Category] || 0) + amt; monthly[monthKey].expense += amt; }
  });
  const monthKeys = Object.keys(monthly).sort();

  return successResponse_('OK', {
    range: range,
    totalIncome: totalIncome, totalExpense: totalExpense, balance: totalIncome - totalExpense,
    transactionCount: rows.length,
    incomeByCategory: incomeByCat, expenseByCategory: expenseByCat,
    monthlyTrend: monthKeys.map(function (k) { return { month: k, income: monthly[k].income, expense: monthly[k].expense, balance: monthly[k].income - monthly[k].expense }; }),
    transactions: rows.sort(function (a, b) { return String(b.Date).localeCompare(String(a.Date)); }).map(cleanTx_)
  });
}

function computeDateRange_(range, dateFrom, dateTo) {
  const tz = Session.getScriptTimeZone() || 'Etc/UTC';
  const today = new Date();
  const fmt = function (d) { return Utilities.formatDate(d, tz, 'yyyy-MM-dd'); };
  var from, to = fmt(today);

  switch (range) {
    case 'today': from = fmt(today); break;
    case 'thisWeek': {
      const day = today.getDay();
      const monday = new Date(today); monday.setDate(today.getDate() - ((day + 6) % 7));
      from = fmt(monday); break;
    }
    case 'thisMonth': from = fmt(new Date(today.getFullYear(), today.getMonth(), 1)); break;
    case 'lastMonth': {
      const first = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const last = new Date(today.getFullYear(), today.getMonth(), 0);
      from = fmt(first); to = fmt(last); break;
    }
    case 'thisYear': from = fmt(new Date(today.getFullYear(), 0, 1)); break;
    case 'custom':
      from = dateFrom || fmt(new Date(today.getFullYear(), today.getMonth(), 1));
      to = dateTo || fmt(today);
      break;
    default: from = fmt(new Date(today.getFullYear(), today.getMonth(), 1));
  }
  return { from: from, to: to };
}

// ============ ACTIVITY LOGS ============

function action_getActivityLogs_(p, authUser) {
  var rows = sheetToObjects_(SHEET_NAMES.LOGS);
  rows.sort(function (a, b) { return String(b.Timestamp).localeCompare(String(a.Timestamp)); });
  if (p.limit) rows = rows.slice(0, parseInt(p.limit, 10));
  return successResponse_('OK', rows.map(function (r) {
    return { LogID: r.LogID, UserID: r.UserID, Username: r.Username, Action: r.Action, Module: r.Module, Description: r.Description, Timestamp: r.Timestamp };
  }));
}

// ============ SETTINGS ============

function action_getSettings_(p, authUser) {
  const rows = sheetToObjects_(SHEET_NAMES.SETTINGS);
  const obj = {};
  rows.forEach(function (r) { obj[r.Setting] = r.Value; });
  return successResponse_('OK', obj);
}

function action_updateSettings_(p, authUser) {
  const sheet = getSheet_(SHEET_NAMES.SETTINGS);
  const rows = sheetToObjects_(SHEET_NAMES.SETTINGS);
  Object.keys(p).forEach(function (key) {
    if (key === 'action' || key === 'token') return;
    const existing = rows.find(function (r) { return r.Setting === key; });
    if (existing) {
      sheet.getRange(existing._row, 2).setValue(p[key]);
    } else {
      sheet.appendRow([key, p[key], '']);
    }
  });
  logActivity_(authUser, 'UPDATE_SETTINGS', 'SETTINGS', authUser.Username + ' updated system settings');
  return successResponse_('Settings updated successfully.');
}

// ============ DEMO / SAMPLE DATA ============

/** Populates sample income/expense records for the currently authenticated user. Admin only. */
function action_seedDemoData_(p, authUser) {
  const cats = sheetToObjects_(SHEET_NAMES.CATEGORIES);
  const incomeCats = cats.filter(function (c) { return c.Type === 'INCOME'; }).map(function (c) { return c.CategoryName; });
  const expenseCats = cats.filter(function (c) { return c.Type === 'EXPENSE'; }).map(function (c) { return c.CategoryName; });
  const sheet = getSheet_(SHEET_NAMES.TRANSACTIONS);
  const now = nowStr_();
  const rows = [];
  const today = new Date();
  for (var m = 0; m < 6; m++) {
    const d = new Date(today.getFullYear(), today.getMonth() - m, 5);
    const dateStr = Utilities.formatDate(d, Session.getScriptTimeZone() || 'Etc/UTC', 'yyyy-MM-dd');
    rows.push([genId_('TXN'), authUser.UserID, 'INCOME', dateStr, incomeCats[0] || 'Salary', '[DEMO] Monthly salary', 1500 + m * 25, 'Bank Transfer', '', 'Sample demo data', now, now, authUser.Username]);
    rows.push([genId_('TXN'), authUser.UserID, 'EXPENSE', dateStr, expenseCats[0] || 'Food', '[DEMO] Groceries', 220 + m * 5, 'Cash', '', 'Sample demo data', now, now, authUser.Username]);
    rows.push([genId_('TXN'), authUser.UserID, 'EXPENSE', dateStr, expenseCats[2] || 'Rent', '[DEMO] Rent payment', 500, 'ABA', '', 'Sample demo data', now, now, authUser.Username]);
  }
  rows.forEach(function (r) { sheet.appendRow(r); });
  logActivity_(authUser, 'SEED_DEMO_DATA', 'SYSTEM', authUser.Username + ' generated demo data');
  return successResponse_('Sample demo data created. Records are tagged [DEMO] so you can find and delete them later.');
}
