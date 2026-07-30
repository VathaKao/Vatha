# Income & Expense Manager

A complete, working Income & Expense Management System built with **HTML/CSS/JavaScript** on the frontend and **Google Sheets + Google Apps Script** as the backend/database. No other server, database, or hosting is required — everything runs on Google's free infrastructure plus any static file host (or even opening the files directly).

---

## 1. What's included

```
income-expense-system/
├── index.html                 Redirects to dashboard or login
├── login.html / register.html Auth pages
├── dashboard.html              Overview, charts, recent transactions
├── income.html / expenses.html Add & manage income / expenses
├── transactions.html           All transactions: search, filter, edit, delete, export
├── reports.html                Date-range reports with charts
├── categories.html             Category management (admin edits, everyone views)
├── users.html                  Admin: user management
├── activity-logs.html          Admin: audit trail
├── profile.html                Edit profile / change password
├── settings.html                System settings (admin) + appearance (everyone)
├── css/style.css               All styling, including dark mode
├── js/                          config.js, api.js, app.js, and one file per page
└── google-apps-script/
    ├── Code.gs                  doGet/doPost router + permission enforcement
    ├── Auth.gs                  register/login/profile/password/first-admin setup
    ├── Data.gs                  transactions, categories, users, dashboard, reports, logs, settings
    └── Utils.gs                 sheet helpers, ID generation, hashing, tokens
```

Every button, form, table, and chart in the frontend calls the real Apps Script API and reads/writes real rows in your Google Sheet. There is no mock or static data (aside from an optional, clearly-tagged demo-data generator you can trigger from Settings).

---

## 2. Create the Google Sheet

1. Go to [Google Sheets](https://sheets.google.com) and create a **new blank spreadsheet**.
2. Name it something like `Income Expense Manager DB`.
3. Copy the **Spreadsheet ID** from its URL:
   `https://docs.google.com/spreadsheets/d/1leg-roA8U_ULZdWNe231t85OplZAq_cS4ziVUO-OafA/edit`
4. You do **not** need to manually create tabs — the backend automatically creates the `Users`, `Transactions`, `Categories`, `ActivityLogs`, and `Settings` sheets (with headers, default settings, and default categories) the first time it runs.

---

## 3. Deploy the Google Apps Script backend

1. In your spreadsheet, go to **Extensions → Apps Script**.
2. Delete the default `Code.gs` boilerplate.
3. Create four script files matching the names in `google-apps-script/` (`Code.gs`, `Auth.gs`, `Data.gs`, `Utils.gs`) and paste in the matching contents from this project.
4. Open `Utils.gs` and set your configuration at the top:
   ```js
   const SPREADSHEET_ID = 'ULZdWNe231t85OplZAq_cS4ziVUO';
   const TOKEN_SECRET = 'REPLACE_WITH_YOUR_OWN_LONG_RANDOM_STRING';
   ```
   Generate a good `TOKEN_SECRET` yourself (30+ random characters) — this is what signs login sessions, so keep it private and unique to your deployment.
5. Save the project (`Ctrl+S` / `Cmd+S`), give it a name like `Income Expense API`.
6. Click **Deploy → New deployment**.
   - Click the gear icon next to "Select type" and choose **Web app**.
   - Description: anything, e.g. "v1".
   - **Execute as: Me** (your account).
   - **Who has access: Anyone** (required so the frontend can call it; access is still fully protected by the app's own login system and per-request permission checks).
   - Click **Deploy**.
7. Authorize the requested permissions when prompted (it needs access to your Sheets).
8. Copy the **Web app URL** shown after deployment — it looks like:
   `https://script.google.com/macros/s/AKfycbyJBkKTnDbxxbWZcUWesJjw3KScCYS0pMdDxHC9KLmLG2L24iX5saWV6wDPmFFBxIQb/exec`

### Updating the backend later
Whenever you change the `.gs` code, go to **Deploy → Manage deployments**, select your active deployment, click the pencil/edit icon, choose **New version**, and click **Deploy** again. The Web App URL stays the same — you do not need to update the frontend.

---

## 4. Configure the frontend

Open `js/config.js` and paste your Web App URL:

```js
const CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbyJBkKTnDbxxbWZcUWesJjw3KScCYS0pMdDxHC9KLmLG2L24iX5saWV6wDPmFFBxIQb/exec",
  CURRENCY: "$",
  SYSTEM_NAME: "Income & Expense Manager",
  ...
};
```

`CURRENCY` and `SYSTEM_NAME` here are just the initial defaults shown before the app finishes loading live settings from the Settings sheet — the real values used everywhere in the app come from the **Settings** sheet (editable from the Settings page once you're logged in as Admin).

---

## 5. Run the app

You can simply open `index.html` directly in a browser, or serve the folder with any static file host (GitHub Pages, Netlify, Firebase Hosting, a simple `python -m http.server`, etc.) — no build step is required.

---

## 6. Create the first Admin account

New registrations always get the `USER` role by design, so you need one initial Admin account. Two ways to do this:

**Option A — quick call from your browser console / any API tool:**
Send a POST request to your Web App URL with this JSON body (this only works while the Users sheet is empty — it automatically refuses once any account exists):
```json
{
  "action": "initAdmin",
  "fullName": "Your Name",
  "username": "admin",
  "email": "you@example.com",
  "phone": "",
  "password": "ChooseAStrongPassword123"
}
```
Example using `fetch` in any browser console:
```js
fetch("https://script.google.com/macros/s/AKfycbyJBkKTnDbxxbWZcUWesJjw3KScCYS0pMdDxHC9KLmLG2L24iX5saWV6wDPmFFBxIQb/exec", {
  method: "POST",
  body: JSON.stringify({ action: "initAdmin", fullName: "Your Name", username: "admin", email: "you@example.com", password: "ChooseAStrongPassword123" })
}).then(r => r.json()).then(console.log);
```

**Option B — register normally, then promote yourself in the Sheet:**
1. Register an account through `register.html` as usual.
2. Open the Google Sheet → `Users` tab.
3. Change that row's `Role` column from `USER` to `ADMIN`.
4. Log out and back in.

Once you have one Admin, use the **Users** page in the app to create additional Admins or Users — no more direct spreadsheet editing needed.

**Changing the admin password afterward:** log in and use **Profile → Change Password**, or have another Admin use **Users → Reset Password** on that account.

---

## 7. Using the system

- **Register / Login** — `register.html` / `login.html`.
- **Dashboard** — totals, monthly income vs expense chart, income/expense-by-category charts, this-month-vs-last-month comparison, recent transactions.
- **Income / Expenses** — add records with date, category, amount, payment method, reference, and note; each list has its own search/filter and inline edit/delete.
- **Transactions** — the master view across both types with full filters (keyword, type, category, payment method, date range, and — for Admins — user), pagination (10/25/50/100 per page), edit modal, delete with confirmation, CSV export, and print.
- **Categories** — everyone can view; Admins can add, edit, activate/deactivate, or delete (categories already used by transactions are safely deactivated instead of deleted).
- **Reports** — Today / This Week / This Month / Last Month / This Year / Custom range, with totals, category breakdowns, a balance trend chart, and CSV export / print.
- **Users** *(Admin only)* — add/edit users, change roles, activate/deactivate, reset passwords, delete.
- **Activity Logs** *(Admin only)* — a searchable audit trail of logins, registrations, and every add/edit/delete action.
- **Profile** — edit your name/email/phone and change your password.
- **Settings** — everyone can switch Light/Dark appearance (saved per-browser); Admins can also change the system name, currency symbol, company name, date format, timezone, and logo, and can generate demo data (clearly tagged `[DEMO]`, safe to delete later from Transactions).

### Changing currency, system name, categories, or users later
- **Currency / system name / company / date format / timezone / logo**: Settings page (Admin) → Save. Every page pulls these live from the Settings sheet, so nothing is hard-coded.
- **Categories**: Categories page (Admin) → Add/Edit/Delete.
- **Users**: Users page (Admin) → Add/Edit/Role/Status/Reset Password/Delete.

---

## 8. Security notes

- Passwords are never stored in plain text — each is stored as `salt$sha256(password+salt)`.
- Login issues a signed, expiring token (HMAC-SHA256, 12-hour expiry) — no plain session IDs, no password ever sent back to the client.
- Every single API action (except `register`, `login`, and the one-time `initAdmin`) requires a valid token, verified again on **every** request on the server side — the frontend never simply "hides" admin buttons and trusts the client.
- Admin-only actions (user management, category management, activity logs, settings, demo data) are enforced by a central allow-list in `Code.gs`, so a normal user cannot call them even by crafting requests directly.
- Ownership is enforced server-side: a normal user can only edit or delete **their own** transactions, even if they try to pass someone else's `UserID` — the backend always checks the transaction's actual owner against the authenticated user, not the client-supplied value.
- Errors shown to users are friendly, generic messages; raw backend errors/stack traces are never returned to the client.
- ID generation (`USR-...`, `TXN-...`, `CAT-...`, `LOG-...`) uses `LockService` to avoid collisions under concurrent use.
- Category deletion is a **soft delete** (deactivation) whenever the category is still referenced by existing transactions, so historical data is never silently orphaned.

---

## 9. Backups

Google Sheets keeps automatic version history (File → Version history → See version history) which you can use to restore any previous state. For manual backups, use **File → Download** (e.g. as `.xlsx`) or **File → Make a copy** periodically, especially before large changes.

---

## 10. Performance notes

- The backend reads each sheet once per request and filters/paginates in memory rather than issuing many small range reads, which keeps it fast even with thousands of rows.
- The Transactions page pages results server-side (10/25/50/100 per page) instead of loading everything into the browser at once.
- `LockService` is only used around the short ID-generation step, not around whole requests, to avoid unnecessary contention.

---

## 11. Troubleshooting

- **"The backend API URL has not been configured yet."** — you haven't pasted your Web App URL into `js/config.js`.
- **"Could not reach the server."** — check the Web App is deployed with **Access: Anyone**, and that the URL ends in `/exec` (not `/dev`).
- **Login says session expired immediately after logging in** — make sure your system clock is correct and that you didn't change `TOKEN_SECRET` after issuing a token (changing the secret invalidates all existing tokens, which is expected).
- **Changes to `.gs` files don't seem to apply** — you need to create a **new deployment version** (Deploy → Manage deployments → Edit → New version), not just save the script.
