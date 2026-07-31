# RSA Superadmin Portal

Standalone frontend for the R.S.A Construction Superadmin Control Centre.

It talks to the same live backend and the same database as the Admin portal —
it is a second front door, not a second system. Extracted from the combined
build where the portal lived at `/superadmin` inside the Admin app.

- **Backend:** `https://rsa-construction-system.onrender.com/api` (unchanged)
- **Admin frontend:** separate repo, separate deployment, untouched

---

## Running it

The app lives in `frontend/`:

```bash
cd frontend
```

```bash
npm install
```

```bash
npm run dev
```

Opens on **http://localhost:5173** — use that exact port. The live backend's
`CLIENT_ORIGIN` allowlist includes `http://localhost:5173` and nothing else on
localhost, so any other port fails CORS.

Sign in with an account that has `isSuperAdmin: true`. Any other account is
rejected at the login screen with a generic message.

---

## Layout

```
frontend/
  index.html
  vite.config.js
  package.json
  .env.example            VITE_API_BASE_URL -> live backend
  src/
    App.jsx               login + portal, nothing else  (written for this repo)
    main.jsx              providers + router            (written for this repo)
    api/                  client.js, index.js           (copied as-is)
    context/              Auth, Language, Theme, Modules (copied as-is)
    i18n/                 translations                  (copied as-is)
    styles/               app.css, print.css, superadmin.css (copied as-is)
    pages/Login.jsx       (copied, one change - see below)
    utils/                format.js, download.js
    components/
      common/             shared icons, dialogs, charts, dynamic fields (copied as-is)
      Superadmin/
        SuperadminPanel.jsx
        Portal/           Overview, AllData, ModuleBuilder, FieldManager,
                          UsersRoles, Automation, AuditLogView, AssistantConsole
```

Not copied: `Dashboard/`, `DeliveryNote/`, `MaterialLedger/`, `Labour/`,
`Voucher/`, `Reports/`, `Layout/`, `data/`, and the three Delivery-Note-only
utils (`itemAmount.js`, `particularsNumbering.js`, `validators.js`). The
production bundle is 110 modules / 315 kB, against 484 / 1.19 MB for the
combined app.

---

## Two things that differ from a straight copy

**1. The portal is mounted at `/superadmin/*`, not at `/`.**

`SuperadminPortal.jsx` builds its left-nav from an absolute
`PORTAL_ROOT = '/superadmin'`, and `Overview.jsx` links to
`/superadmin/builder`, `/superadmin/fields`, `/superadmin/automation` and
`/superadmin/audit`. Mounting at `/superadmin/*` keeps every copied portal file
byte-identical to the source; mounting at `/` would have meant editing both.
`/` redirects to `/superadmin`, so the extra segment is invisible in normal use.

**2. `Login.jsx` — one change, and it was not optional.**

The source navigated to `/dashboard` after login. That route does not exist in
this app, so login would have succeeded and gone nowhere. It now checks
`isSuperAdmin`, sends superadmins to `/superadmin`, and for anyone else drops
the session and shows *"This portal is restricted to superadmin accounts."*

The dropped session is a small addition beyond the brief. Without it a
non-superadmin ends up authenticated on a login form that redirects to itself
forever, which reads as a broken form rather than a refusal. The message is
deliberately generic and reveals nothing about what the portal contains. Revert
to a silent `navigate('/superadmin')` if you would rather have the pure bounce.

`SuperadminPanel.jsx` also has a `<Link to="/dashboard">`, but it renders only
in the `!embedded` branch and the portal always mounts it as
`<SuperadminPanel embedded />`, so it is unreachable here. Left untouched.

---

## Before deploying

Add the deployed URL to the live backend's `CLIENT_ORIGIN` in Render's
environment settings, comma-separated alongside the Admin frontend's URL:

```
CLIENT_ORIGIN=https://<admin-url>,https://<this-app-url>
```

Without it every request from this app fails CORS.

Set `VITE_API_BASE_URL` in the host's build environment too — `.env` is
gitignored and does not ship.

Since this is a single-page app on a splat route, point unknown paths at
`index.html` (Render: *Redirect/Rewrite* `/*` → `/index.html`, rewrite) or a
refresh on `/superadmin/audit` will 404.
