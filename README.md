# ÉVENTRA • Event discovery, reservations and administration

React, Django REST Framework and PostgreSQL power ÉVENTRA. The four implementation phases cover identity, event publishing and discovery, reservations, customer self-service, staff reporting and release preparation. The seed programme is fictional. Payments are optional simulations only.

## Render demo

[Deploy the private GitHub repository on Render](https://render.com/deploy?repo=https://github.com/kirangeketan26-design/eventra). Give Render access to this repository only. Review both plans before applying the Blueprint. The [free plan](https://render.com/docs/free) has a 30-day PostgreSQL lifetime and temporary upload storage. The initial launch migrates the database and loads the fictional programme. Local users and secrets stay on the development machine.

## Start this workspace again

On this configured Windows machine, double-click **Start Eventra.cmd** in the project folder. It checks both web services and opens the homepage. Keep the window open if it started either server. For manual startup, follow the steps below.

Open two PowerShell terminals in the project folder. Use the same host throughout so that the browser sends the right cookies.

Terminal 1 runs the local database and API.

```powershell
python scripts/database.py
.venv/Scripts/python backend/manage.py migrate
.venv/Scripts/python backend/manage.py seed_programme
.venv/Scripts/python backend/manage.py runserver 127.0.0.1:8000
```

Terminal 2 runs the website.

```powershell
Set-Location frontend
npm.cmd run dev
```

Open [Home](http://127.0.0.1:5173/) or [Explore events](http://127.0.0.1:5173/events). For the sample Ajay–Atul concert, choose **Explore stadium in 3D** on the homepage. Press **Play tour** to watch a short flight into the stands, or choose a block and seat yourself. At other events, open the preview on the event page. Pick a place and choose **View from seat** to look around. The gallery uses general admission. Sign in to select seats for five minutes, or let ÉVENTRA assign seats automatically. Review the total and confirm. Your [dashboard](http://127.0.0.1:5173/dashboard) links to upcoming tickets and history. The original [design samples](http://127.0.0.1:5173/design) are separate from the live site.

Staff choose from [13 interactive venues](docs/venues.md). Each model illustrates the chosen layout and capacity. Seat numbers are part of the reservation. Confirm layouts with each venue before using them for in-person admission. The 2D map works with a keyboard and opens automatically if the device cannot display 3D.

See [catalogue operations](docs/catalogue.md) for staff setup, publishing, image uploads, support email and sample data. See [reservation rules](docs/reservations.md) for retries, simulated payments and cancellation.

Stop each web server with Ctrl+C. Stop only the isolated development database with `python scripts/database.py stop`. Starting it again preserves accounts.

## First setup on another Windows machine

Tested with Python 3.14, Node 24, PostgreSQL 18 and Chrome. Install Git and the PostgreSQL command-line tools. Set `PG_BIN` if the tools are outside the usual installation folder. Run these commands once, then follow the startup steps.

```powershell
python -m venv .venv
.venv/Scripts/python -m pip install -r backend/requirements.txt
npm.cmd ci --prefix frontend
```

The database script creates a local PostgreSQL cluster in `.local/postgres` on 127.0.0.1 port 55489. It generates a password and a Django secret, leaving your system service alone. Keep `.local` and `backend/.env` private. To use an existing database instead, skip the script and copy `backend/.env.example` to `backend/.env` with your own values. Django tests need a role allowed to create test databases.

## Try the account flow

1. Create an account with a full name, email and a strong password. The profile opens immediately. Change your display name, then reload.
2. Open a second tab. Sign out in one tab and confirm the other tab returns to sign-in.
3. Sign in with Remember me for a 14-day session. Without it, the refresh cookie is a browser session cookie with a 12-hour server limit.
4. Choose Forgot password. In development, open the newest message in `.local/mail` and copy its complete link, including the part after the hash. The link expires after 30 minutes and works once. Changing the password ends all current sessions.
5. Run `.venv/Scripts/python backend/manage.py create_editor` to set up a separate staff login. Visit [Admin dashboard](http://127.0.0.1:5173/admin) to view reporting, publish events, manage categories, inspect customers, cancel eligible bookings and export reports. Never reuse a test password from the automated fixtures.

## Project map

| Location | Responsibility |
| --- | --- |
| frontend/src/components | Shared controls, artwork, help dialog and design samples |
| frontend/src/pages | Account, catalogue, publishing, checkout and ticket screens |
| frontend/src/seating | Three.js venues, camera controls, accessible seat map and hold updates |
| frontend/src/admin | Staff workspace, charts, directories, booking management and exports |
| frontend/src/context | Session state, notifications and cross-tab updates |
| frontend/src/services/api.js | Axios, CSRF headers and shared access-token refresh |
| backend/config | Settings and API routes |
| backend/accounts | Users, permissions, validation, authentication and tests |
| backend/events | Public catalogue, staff permissions, uploads and demo data |
| backend/bookings | Reservations, transactional inventory checks and ticket APIs |
| backend/operations | Staff reporting, metrics, customer directory and exports |
| docs | [Data model](docs/schema.md), [OpenAPI](docs/openapi.yml) and [Postman requests](docs/Eventra.postman_collection.json) |

## How authentication works

React requests a CSRF cookie on startup. Django validates the form and stores a salted password hash. The access JWT stays in memory for ten minutes. A separate HttpOnly cookie scoped to the authentication endpoints allows refresh. The browser never writes a JWT to local storage. A timestamp signals changes between tabs. JWT validation also checks a server-side session record, so logout immediately revokes access for that device.

## Verify changes

From the project root, run each command separately. The last test builds the frontend and launches a temporary preview on port 5174. It uses Chrome, a temporary Django server and a disposable PostgreSQL test database. Keep port 5174 free and run the database suites sequentially.

```powershell
Set-Location backend
../.venv/Scripts/python manage.py check
../.venv/Scripts/python manage.py makemigrations --check --dry-run
../.venv/Scripts/python manage.py test
../.venv/Scripts/python manage.py spectacular --file ../docs/openapi.yml --validate --fail-on-warn
../.venv/Scripts/python manage.py test accounts.browser
```

For a production frontend build alone, run `npm.cmd run build --prefix frontend` from the root.

## API and Postman

Open [Swagger UI](http://127.0.0.1:8000/api/docs/) or [database health](http://127.0.0.1:8000/api/v1/health/). Import the collection from docs into Postman. Set local collection variables `email` and `password` to a fresh test identity and `staff_email` and `staff_password` to a staff account. Keep cookies enabled and run the requests in order. On a seeded local database this creates a real account and a cancelled sample reservation. Do not export credentials or live tokens.

For an automated run against a disposable database, run these commands from the project root. Newman is only needed for this test.

```powershell
npm.cmd install --prefix .local/tools newman
Set-Location backend
../.venv/Scripts/python manage.py test accounts.postman
```

## Before public deployment

The [release guide](docs/release.md) covers the production image, managed PostgreSQL, TLS, email delivery, media storage, backup and rollback, and the complete release check. Use a dedicated database role, private secrets and a trusted HTTPS proxy.
