/**
 * Utils.gs
 * Core configuration, sheet helpers, ID generation, auth token & password
 * hashing utilities, and standard API response helpers.
 *
 * IMPORTANT: Change SPREADSHEET_ID and TOKEN_SECRET before deploying.
 */

// ============ CONFIGURATION ============
const SPREADSHEET_ID = 'YOUR_GOOGLE_SHEET_ID'; // <-- put your Spreadsheet ID here
// Random secret used to sign auth tokens. Change this to your own long random string.
const TOKEN_SECRET = 'CHANGE_THIS_TO_A_LONG_RANDOM_SECRET_STRING_1234567890';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const SHEET_NAMES = {
  USERS: 'Users',
  TRANSACTIONS: 'Transactions',
  CATEGORIES: 'Categories',
  LOGS: 'ActivityLogs',
  SETTINGS: 'Settings'
};

const SHEET_HEADERS = {
  Users: ['UserID', 'FullName', 'Username', 'Email', 'Phone', 'PasswordHash', 'Role', 'Status', 'CreatedAt', 'UpdatedAt', 'LastLogin'],
  Transactions: ['TransactionID', 'UserID', 'Type', 'Date', 'Category', 'Description', 'Amount', 'PaymentMethod', 'Reference', 'Note', 'CreatedAt', 'UpdatedAt', 'CreatedBy'],
  Categories: ['CategoryID', 'CategoryName', 'Type', 'Description', 'Status', 'CreatedAt', 'UpdatedAt'],
  ActivityLogs: ['LogID', 'UserID', 'Username', 'Action', 'Module', 'Description', 'Timestamp'],
  Settings: ['Setting', 'Value', 'Description']
};

const DEFAULT_SETTINGS = [
  ['SystemName', 'Income & Expense Manager', 'Name of the system shown in UI'],
  ['Currency', '$', 'Currency symbol used across the app'],
  ['CompanyName', 'My Company', 'Company / organization name'],
  ['Logo', '', 'URL to a logo image (optional)'],
  ['DateFormat', 'YYYY-MM-DD', 'Preferred date format'],
  ['DefaultLanguage', 'en', 'Default UI language'],
  ['Timezone', Session.getScriptTimeZone() || 'Etc/UTC', 'Timezone used for date calculations']
];

const DEFAULT_CATEGORIES = [
  ['Salary', 'INCOME'], ['Business', 'INCOME'], ['Sales', 'INCOME'],
  ['Commission', 'INCOME'], ['Bonus', 'INCOME'], ['Other Income', 'INCOME'],
  ['Food', 'EXPENSE'], ['Transportation', 'EXPENSE'], ['Rent', 'EXPENSE'],
  ['Utilities', 'EXPENSE'], ['Shopping', 'EXPENSE'], ['Education', 'EXPENSE'],
  ['Healthcare', 'EXPENSE'], ['Entertainment', 'EXPENSE'], ['Business', 'EXPENSE'],
  ['Other Expense', 'EXPENSE']
];

// ============ SPREADSHEET / SHEET HELPERS ============

function getSS_() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

/** Returns the sheet, creating it (with headers) if missing. */
function getSheet_(name) {
  const ss = getSS_();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    const headers = SHEET_HEADERS[name];
    if (headers) sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else if (sheet.getLastRow() === 0 && SHEET_HEADERS[name]) {
    sheet.getRange(1, 1, 1, SHEET_HEADERS[name].length).setValues([SHEET_HEADERS[name]]);
  }
  return sheet;
}

/** Ensures all required sheets exist with headers, default settings, and default categories. */
function ensureDatabase_() {
  Object.keys(SHEET_NAMES).forEach(function (k) { getSheet_(SHEET_NAMES[k]); });

  const settingsSheet = getSheet_(SHEET_NAMES.SETTINGS);
  if (settingsSheet.getLastRow() < 2) {
    settingsSheet.getRange(2, 1, DEFAULT_SETTINGS.length, 3).setValues(DEFAULT_SETTINGS);
  }

  const catSheet = getSheet_(SHEET_NAMES.CATEGORIES);
  if (catSheet.getLastRow() < 2) {
    const now = nowStr_();
    const rows = DEFAULT_CATEGORIES.map(function (c, i) {
      return [genId_('CAT'), c[0], c[1], '', 'ACTIVE', now, now];
    });
    catSheet.getRange(2, 1, rows.length, 7).setValues(rows);
  }
}

/** Reads a sheet fully into an array of objects keyed by header row. */
function sheetToObjects_(sheetName) {
  const sheet = getSheet_(sheetName);
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2) return [];
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  return values.map(function (row, idx) {
    const obj = { _row: idx + 2 };
    headers.forEach(function (h, i) { obj[h] = row[i]; });
    return obj;
  });
}

function findRowById_(sheetName, idColumnName, idValue) {
  const rows = sheetToObjects_(sheetName);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][idColumnName]) === String(idValue)) return rows[i];
  }
  return null;
}

function updateRowById_(sheetName, idColumnName, idValue, updates) {
  const sheet = getSheet_(sheetName);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const row = findRowById_(sheetName, idColumnName, idValue);
  if (!row) return false;
  const rowIndex = row._row;
  Object.keys(updates).forEach(function (key) {
    const col = headers.indexOf(key);
    if (col !== -1) sheet.getRange(rowIndex, col + 1).setValue(updates[key]);
  });
  return true;
}

function deleteRowById_(sheetName, idColumnName, idValue) {
  const row = findRowById_(sheetName, idColumnName, idValue);
  if (!row) return false;
  getSheet_(sheetName).deleteRow(row._row);
  return true;
}

// ============ ID GENERATION (locked to avoid duplicates) ============

function genId_(prefix) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties();
    const key = 'SEQ_' + prefix;
    let seq = parseInt(props.getProperty(key) || '0', 10) + 1;
    props.setProperty(key, String(seq));
    const datePart = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Etc/UTC', 'yyyyMMdd');
    const seqStr = ('0000' + seq).slice(-4);
    if (prefix === 'CAT') return prefix + '-' + seqStr;
    return prefix + '-' + datePart + '-' + seqStr;
  } finally {
    lock.releaseLock();
  }
}

function nowStr_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Etc/UTC', 'yyyy-MM-dd HH:mm:ss');
}

// ============ PASSWORD HASHING ============

function randomSalt_() {
  return Utilities.getUuid().replace(/-/g, '');
}

function hashPassword_(password, salt) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, password + ':' + salt);
  const hex = digest.map(function (b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
  return hex;
}

function makePasswordHash_(password) {
  const salt = randomSalt_();
  return salt + '$' + hashPassword_(password, salt);
}

function verifyPassword_(password, storedHash) {
  const parts = String(storedHash).split('$');
  if (parts.length !== 2) return false;
  return hashPassword_(password, parts[0]) === parts[1];
}

// ============ AUTH TOKENS (stateless, HMAC-signed) ============

function base64UrlEncode_(str) {
  return Utilities.base64EncodeWebSafe(Utilities.newBlob(str).getBytes()).replace(/=+$/, '');
}
function base64UrlDecode_(str) {
  return Utilities.newBlob(Utilities.base64DecodeWebSafe(str)).getDataAsString();
}

function generateToken_(userId, role) {
  const payload = JSON.stringify({ uid: userId, role: role, exp: Date.now() + TOKEN_TTL_MS });
  const payloadB64 = base64UrlEncode_(payload);
  const sig = Utilities.computeHmacSha256Signature(payloadB64, TOKEN_SECRET);
  const sigHex = sig.map(function (b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
  return payloadB64 + '.' + sigHex;
}

/** Returns {uid, role} if valid, otherwise null. */
function verifyToken_(token) {
  if (!token || token.indexOf('.') === -1) return null;
  const parts = token.split('.');
  const payloadB64 = parts[0], sig = parts[1];
  const expectedSig = Utilities.computeHmacSha256Signature(payloadB64, TOKEN_SECRET)
    .map(function (b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
  if (expectedSig !== sig) return null;
  try {
    const payload = JSON.parse(base64UrlDecode_(payloadB64));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

/** Verifies token + loads user row. Throws ApiError on failure. */
function requireAuth_(token) {
  const payload = verifyToken_(token);
  if (!payload) throw new ApiError_('Session expired. Please login again.', 'UNAUTHORIZED');
  const user = findRowById_(SHEET_NAMES.USERS, 'UserID', payload.uid);
  if (!user || user.Status !== 'ACTIVE') throw new ApiError_('Account not found or inactive.', 'UNAUTHORIZED');
  return user;
}

function requireAdmin_(token) {
  const user = requireAuth_(token);
  if (user.Role !== 'ADMIN') throw new ApiError_('Admin permission required.', 'FORBIDDEN');
  return user;
}

// ============ RESPONSE / ERROR HELPERS ============

function ApiError_(message, code) {
  this.message = message;
  this.code = code || 'ERROR';
}
ApiError_.prototype = Object.create(Error.prototype);

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function successResponse_(message, data) {
  return jsonResponse_({ success: true, message: message || 'OK', data: data !== undefined ? data : {} });
}

function errorResponse_(message, code) {
  return jsonResponse_({ success: false, message: message || 'Something went wrong.', error: code || 'ERROR' });
}

// ============ ACTIVITY LOG ============

function logActivity_(user, action, module, description) {
  try {
    const sheet = getSheet_(SHEET_NAMES.LOGS);
    sheet.appendRow([
      genId_('LOG'),
      user ? user.UserID : '',
      user ? user.Username : 'system',
      action,
      module,
      description,
      nowStr_()
    ]);
  } catch (e) {
    // Never let logging failures break the main operation.
  }
}

// ============ VALIDATION HELPERS ============

function isValidEmail_(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || ''));
}

function isValidAmount_(amount) {
  const n = Number(amount);
  return !isNaN(n) && isFinite(n) && n > 0;
}

function sanitizeStr_(str) {
  return String(str === undefined || str === null ? '' : str).trim();
}
