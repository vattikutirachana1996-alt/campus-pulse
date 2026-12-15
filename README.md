# Campus Pulse

## Before you start: install Docker (once)

The database runs in Docker, so install it before running `docker compose up -d`.

### Windows

1. Download **Docker Desktop for Windows** from https://www.docker.com/products/docker-desktop/ and run the installer.
2. Keep **"Use WSL 2 instead of Hyper-V"** ticked and finish the installer.
3. Restart the computer when asked.
4. Open **Docker Desktop** from the Start menu, accept the terms (you can skip signing in), and wait until the bottom-left corner shows **Engine running**.
   - If it says WSL needs to be updated, open PowerShell and run `wsl --update`, then open Docker Desktop again.
5. Optional, so you never need its window: in Docker Desktop **Settings → General**, turn on **"Start Docker Desktop when you sign in to your computer"** and turn off **"Open Docker Dashboard when Docker Desktop starts"**. It then runs in the background and you only use the terminal.
6. Open a **new** terminal (PowerShell or Git Bash) and check:
   ```
   docker --version
   docker compose version
   ```

Docker Desktop must be running (in the background is enough) whenever you use the app.

### Linux

```bash
curl -fsSL https://get.docker.com | sudo sh   # installs Docker Engine and Compose
sudo usermod -aG docker $USER                 # use docker without sudo (log out and in once)
sudo systemctl enable --now docker            # start now and on every boot
docker compose version
```

## Run the app

Database (PostgreSQL 16 in Docker): `docker compose up -d` from the project root → localhost:5432
Backend (Java 17, Spring Boot 4): `cd backend && mvn spring-boot:run`  → http://localhost:8080
Frontend (React + Vite): `cd frontend && npm install && npm run dev` → http://localhost:5173

Start them in that order. The database keeps running in the background (also after a restart) until you run `docker compose stop`.

## Shared data (db/data.sql)

The data (users, issues, votes, notifications) is shared through git in `db/data.sql`, a plain SQL file:

- **On commit**, a git hook saves the current database into `db/data.sql` and adds it to the commit. If the database is not running, the commit still goes ahead with the previous file.
- **On pull**, if `db/data.sql` changed, a git hook loads it into your local database. This replaces your local data, so commit your own changes first.
- **On a new machine**, `docker compose up -d` loads `db/data.sql` automatically the first time.

The hooks switch on when you run `npm install` in `frontend` (or run `git config core.hooksPath .githooks` once). To do it by hand: `sh scripts/db-export.sh` saves, `sh scripts/db-import.sh` loads.

Sign-in tokens are not saved in the file, so everyone signs in again after loading it. The file contains usernames, password hashes and student details, so keep the repository private if the data is real. If two people change the data and both commit, git reports a conflict in `db/data.sql`; it works best when one person changes the data.

To look inside the database: `docker compose exec db psql -U campuspulse -d campuspulse`, then for example `SELECT * FROM app_users;`. To start again from `db/data.sql` with a clean database: `docker compose down -v`, then `docker compose up -d` (this deletes the local data).

Before starting the backend, set `CAMPUSPULSE_ADMIN_USER` and `CAMPUSPULSE_ADMIN_PASS`. The easiest way is to copy `.env.example` to `.env` in the project root and fill them in. You can also set them in your environment. Use a strong, unique password and do not commit it. For PowerShell:

```powershell
$env:CAMPUSPULSE_ADMIN_USER = "admin"
$env:CAMPUSPULSE_ADMIN_PASS = "replace-with-a-strong-unique-password"
cd backend
mvn spring-boot:run
````

To access the admin dashboard, open the app, select **Admin** on the sign-in screen, and use the username and password configured in those environment variables. Admins get a separate issue-management dashboard with status controls and issue deletion; student and staff accounts use the Student / Staff sign-in option.

The Admin dashboard includes an in-app notification bell for new complaints, high/critical complaints, and complaint status changes. Notifications are stored in the database, refresh automatically while an Admin is signed in, and are removed when their associated complaint is deleted. No email or push notifications are sent.

Student and Staff accounts use a username and password. Email is not collected, and password recovery by email is not enabled.

Each user can support (upvote) an issue only once, and reporters automatically count as the first supporter of their own issue. Reporting the same problem at the same place while it is still open merges into the existing issue instead of creating a new one, and notifies the Admin. Sign-ins are stored in the database, so restarting the backend does not log anyone out.

Students give their college details (department, section, block, floor, roll number and mobile number) when they create an account; a student whose details are missing is asked for them once after signing in, and can edit them later from the user menu. Roll numbers are unique. Student accounts created before this feature are given mock details automatically when the backend starts.

## Ports

| Part | Default port | Change it in `.env` |
|---|---|---|
| Database (PostgreSQL) | 5432 | `DB_PORT=...` |
| Backend (Spring Boot) | 8080 | `SERVER_PORT=...` |
| Frontend (Vite) | 5173 | picks the next free port by itself |

Only change a port if another program on your machine already uses it. The setting goes in your own `.env`, which is never committed, so the defaults stay the same for everyone else.

**"Port 8080 was already in use"**: another program (for example a web server or an old backend run) is holding the port. Stop that program, or add a line such as `SERVER_PORT=8090` to `.env` in the project root. The backend and the Vite dev proxy both read it, so restart both afterwards.

**"Port 5432 ... already allocated"** when starting the database: a PostgreSQL is already installed on your machine. Add `DB_PORT=5433` to `.env`, then run `docker compose up -d` and restart the backend.

## Deploy to Render (demo)
**Live Website:** [https://campus-pulse-hmit.onrender.com](https://campus-pulse-hmit.onrender.com)

The root `render.yaml` Blueprint creates a Spring Boot API and a private PostgreSQL database. The frontend remains a separate Render static site. The backend uses Render's `PORT`; no local `.env` values are included.

1. Push the project to GitHub.
2. In the Render Dashboard, choose **New → Blueprint**, select the `campus-pulse` repository, and apply the Blueprint. It creates the API and database without replacing the existing frontend site.
3. After the API deploys, copy its public `onrender.com` URL. In the existing `campus-pulse` static site's **Environment** settings, add `VITE_API_BASE` with that URL, then save and rebuild/redeploy the site.
4. The admin username is `admin`; the admin password is generated by Render and can be viewed in the API service's Environment settings.

This Blueprint targets Render's **Free** plans for a demo. Free web services spin down after inactivity, and free PostgreSQL databases expire after 30 days. Upgrade the database before relying on its data. Render starts with a new, empty database; it does not automatically import local `db/data.sql`. Register fresh accounts after deployment. Do not migrate real user data without planning a secure backup and migration.
