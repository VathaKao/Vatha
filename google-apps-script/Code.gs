/**
 * Code.gs
 * Entry point for the Web App. Routes every request to the matching
 * action_* function and enforces authentication / role permissions
 * centrally, in one place, so no endpoint can accidentally skip a check.
 *
 * Deploy this project as a Web App (Execute as: Me, Access: Anyone).
 */

// Actions that do NOT require a valid auth token.
const PUBLIC_ACTIONS = ['register', 'login', 'initAdmin'];

// Actions that require the caller to be an ADMIN.
const ADMIN_ACTIONS = [
  'getUsers', 'addUser', 'updateUser', 'deleteUser', 'updateUserStatus', 'resetUserPassword',
  'addCategory', 'updateCategory', 'deleteCategory',
  'getActivityLogs', 'updateSettings', 'seedDemoData'
];

const ACTIONS = {
  register: action_register_,
  login: action_login_,
  initAdmin: action_initAdmin_,
  logout: action_logout_,
  getProfile: action_getProfile_,
  updateProfile: action_updateProfile_,
  changePassword: action_changePassword_,

  getDashboard: action_getDashboard_,
  getTransactions: action_getTransactions_,
  addTransaction: action_addTransaction_,
  updateTransaction: action_updateTransaction_,
  deleteTransaction: action_deleteTransaction_,

  getCategories: action_getCategories_,
  addCategory: action_addCategory_,
  updateCategory: action_updateCategory_,
  deleteCategory: action_deleteCategory_,

  getUsers: action_getUsers_,
  addUser: action_addUser_,
  updateUser: action_updateUser_,
  updateUserStatus: action_updateUserStatus_,
  resetUserPassword: action_resetUserPassword_,
  deleteUser: action_deleteUser_,

  getReports: action_getReports_,
  getActivityLogs: action_getActivityLogs_,
  getSettings: action_getSettings_,
  updateSettings: action_updateSettings_,
  seedDemoData: action_seedDemoData_
};

function doGet(e) {
  return handleRequest_(e);
}

function doPost(e) {
  return handleRequest_(e);
}

function handleRequest_(e) {
  try {
    ensureDatabase_();

    var p = {};
    if (e && e.postData && e.postData.contents) {
      try { p = JSON.parse(e.postData.contents); } catch (err) { p = {}; }
    }
    if (e && e.parameter) {
      Object.keys(e.parameter).forEach(function (k) { if (p[k] === undefined) p[k] = e.parameter[k]; });
    }

    const action = sanitizeStr_(p.action);
    if (!action || !ACTIONS[action]) {
      return errorResponse_('Unknown API action: ' + action, 'NOT_FOUND');
    }

    var authUser = null;
    if (PUBLIC_ACTIONS.indexOf(action) === -1) {
      authUser = requireAuth_(p.token);
      if (ADMIN_ACTIONS.indexOf(action) !== -1 && authUser.Role !== 'ADMIN') {
        return errorResponse_('Admin permission required.', 'FORBIDDEN');
      }
    }

    return ACTIONS[action](p, authUser);
  } catch (err) {
    if (err instanceof ApiError_) {
      return errorResponse_(err.message, err.code);
    }
    // Never leak raw backend errors to the client.
    return errorResponse_('Unable to process your request. Please try again.', 'SERVER_ERROR');
  }
}
