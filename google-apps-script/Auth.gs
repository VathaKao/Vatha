/**
 * Auth.gs
 * Registration, login, profile, password management, and first-admin setup.
 */

function action_register_(p) {
  const fullName = sanitizeStr_(p.fullName);
  const username = sanitizeStr_(p.username).toLowerCase();
  const email = sanitizeStr_(p.email).toLowerCase();
  const phone = sanitizeStr_(p.phone);
  const password = String(p.password || '');

  if (!fullName || !username || !email || !password) {
    throw new ApiError_('Please complete all required fields.', 'VALIDATION');
  }
  if (!isValidEmail_(email)) throw new ApiError_('Please enter a valid email address.', 'VALIDATION');
  if (password.length < 8) throw new ApiError_('Password must be at least 8 characters.', 'VALIDATION');
  if (password !== String(p.confirmPassword || '')) throw new ApiError_('Passwords do not match.', 'VALIDATION');

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const users = sheetToObjects_(SHEET_NAMES.USERS);
    const usernameTaken = users.some(function (u) { return String(u.Username).toLowerCase() === username; });
    if (usernameTaken) throw new ApiError_('This username is already taken.', 'VALIDATION');
    const emailTaken = users.some(function (u) { return String(u.Email).toLowerCase() === email; });
    if (emailTaken) throw new ApiError_('This email is already registered.', 'VALIDATION');

    const userId = genId_('USR');
    const now = nowStr_();
    getSheet_(SHEET_NAMES.USERS).appendRow([
      userId, fullName, username, email, phone,
      makePasswordHash_(password), 'USER', 'ACTIVE', now, now, ''
    ]);
    logActivity_({ UserID: userId, Username: username }, 'REGISTER', 'AUTH', 'New user registered: ' + username);
    return successResponse_('Registration successful. You can now log in.', { userId: userId });
  } finally {
    lock.releaseLock();
  }
}

function action_login_(p) {
  const identifier = sanitizeStr_(p.identifier).toLowerCase();
  const password = String(p.password || '');
  if (!identifier || !password) throw new ApiError_('Please enter your username/email and password.', 'VALIDATION');

  const users = sheetToObjects_(SHEET_NAMES.USERS);
  const user = users.find(function (u) {
    return String(u.Username).toLowerCase() === identifier || String(u.Email).toLowerCase() === identifier;
  });
  if (!user) throw new ApiError_('Invalid username/email or password.', 'AUTH');
  if (!verifyPassword_(password, user.PasswordHash)) throw new ApiError_('Invalid username/email or password.', 'AUTH');
  if (user.Status !== 'ACTIVE') throw new ApiError_('Your account is deactivated. Contact an administrator.', 'FORBIDDEN');

  const token = generateToken_(user.UserID, user.Role);
  updateRowById_(SHEET_NAMES.USERS, 'UserID', user.UserID, { LastLogin: nowStr_() });
  logActivity_(user, 'LOGIN', 'AUTH', user.Username + ' logged in');

  return successResponse_('Login successful.', {
    token: token,
    user: publicUser_(user)
  });
}

function action_logout_(p, authUser) {
  logActivity_(authUser, 'LOGOUT', 'AUTH', authUser.Username + ' logged out');
  return successResponse_('Logged out.');
}

function action_getProfile_(p, authUser) {
  return successResponse_('OK', publicUser_(authUser));
}

function action_updateProfile_(p, authUser) {
  const fullName = sanitizeStr_(p.fullName);
  const email = sanitizeStr_(p.email).toLowerCase();
  const phone = sanitizeStr_(p.phone);
  if (!fullName || !email) throw new ApiError_('Please complete all required fields.', 'VALIDATION');
  if (!isValidEmail_(email)) throw new ApiError_('Please enter a valid email address.', 'VALIDATION');

  if (email !== String(authUser.Email).toLowerCase()) {
    const users = sheetToObjects_(SHEET_NAMES.USERS);
    const taken = users.some(function (u) { return String(u.Email).toLowerCase() === email && u.UserID !== authUser.UserID; });
    if (taken) throw new ApiError_('This email is already in use.', 'VALIDATION');
  }

  updateRowById_(SHEET_NAMES.USERS, 'UserID', authUser.UserID, {
    FullName: fullName, Email: email, Phone: phone, UpdatedAt: nowStr_()
  });
  logActivity_(authUser, 'UPDATE_PROFILE', 'PROFILE', authUser.Username + ' updated their profile');
  const updated = findRowById_(SHEET_NAMES.USERS, 'UserID', authUser.UserID);
  return successResponse_('Profile updated successfully.', publicUser_(updated));
}

function action_changePassword_(p, authUser) {
  const current = String(p.currentPassword || '');
  const next = String(p.newPassword || '');
  const confirm = String(p.confirmPassword || '');
  if (!current || !next || !confirm) throw new ApiError_('Please complete all required fields.', 'VALIDATION');
  if (!verifyPassword_(current, authUser.PasswordHash)) throw new ApiError_('Current password is incorrect.', 'VALIDATION');
  if (next.length < 8) throw new ApiError_('New password must be at least 8 characters.', 'VALIDATION');
  if (next !== confirm) throw new ApiError_('New passwords do not match.', 'VALIDATION');

  updateRowById_(SHEET_NAMES.USERS, 'UserID', authUser.UserID, {
    PasswordHash: makePasswordHash_(next), UpdatedAt: nowStr_()
  });
  logActivity_(authUser, 'CHANGE_PASSWORD', 'PROFILE', authUser.Username + ' changed their password');
  return successResponse_('Password changed successfully.');
}

/**
 * One-time setup action to create the first Admin account.
 * Only works while there are zero users in the system, so it cannot be
 * abused later. Call it once via the API with action "initAdmin".
 */
function action_initAdmin_(p) {
  const users = sheetToObjects_(SHEET_NAMES.USERS);
  if (users.length > 0) throw new ApiError_('Setup already completed. An account already exists.', 'FORBIDDEN');

  const fullName = sanitizeStr_(p.fullName) || 'System Administrator';
  const username = sanitizeStr_(p.username).toLowerCase();
  const email = sanitizeStr_(p.email).toLowerCase();
  const password = String(p.password || '');
  if (!username || !email || !password) throw new ApiError_('Please complete all required fields.', 'VALIDATION');
  if (!isValidEmail_(email)) throw new ApiError_('Please enter a valid email address.', 'VALIDATION');
  if (password.length < 8) throw new ApiError_('Password must be at least 8 characters.', 'VALIDATION');

  const userId = genId_('USR');
  const now = nowStr_();
  getSheet_(SHEET_NAMES.USERS).appendRow([
    userId, fullName, username, email, sanitizeStr_(p.phone),
    makePasswordHash_(password), 'ADMIN', 'ACTIVE', now, now, ''
  ]);
  logActivity_({ UserID: userId, Username: username }, 'INIT_ADMIN', 'AUTH', 'Initial admin account created: ' + username);
  return successResponse_('Admin account created. You can now log in.', { userId: userId });
}

function publicUser_(user) {
  return {
    UserID: user.UserID, FullName: user.FullName, Username: user.Username,
    Email: user.Email, Phone: user.Phone, Role: user.Role, Status: user.Status,
    CreatedAt: user.CreatedAt, LastLogin: user.LastLogin
  };
}
