# Campus Pulse
Backend (Java 17, Spring Boot 4, H2): `cd backend && mvn spring-boot:run`  → http://localhost:8080
Frontend (React + Vite): `cd frontend && npm install && npm run dev` → http://localhost:5173
H2 console: http://localhost:8080/h2-console  (jdbc:h2:file:./data/campuspulse)

Before starting the backend, set `CAMPUSPULSE_ADMIN_USER` and `CAMPUSPULSE_ADMIN_PASS`. The easiest way is to copy `.env.example` to `.env` in the project root and fill them in. You can also set them in your environment. Use a strong, unique password and do not commit it. For PowerShell:

```powershell
$env:CAMPUSPULSE_ADMIN_USER = "admin"
$env:CAMPUSPULSE_ADMIN_PASS = "replace-with-a-strong-unique-password"
cd backend
mvn spring-boot:run
````

To access the admin dashboard, open the app, select **Admin** on the sign-in screen, and use the username and password configured in those environment variables. Admins get a separate issue-management dashboard with status controls and issue deletion; student and staff accounts use the Student / Staff sign-in option.

The Admin dashboard includes an in-app notification bell for new complaints, high/critical complaints, and complaint status changes. Notifications are stored in the local H2 database, refresh automatically while an Admin is signed in, and are removed when their associated complaint is deleted. No email or push notifications are sent.

Student and Staff accounts use a username and password. Email is not collected, and password recovery by email is not enabled.

Each user can support (upvote) an issue only once, and reporters automatically count as the first supporter of their own issue. Reporting the same problem at the same place while it is still open merges into the existing issue instead of creating a new one, and notifies the Admin. Sign-ins are stored in the H2 database, so restarting the backend does not log anyone out.

Students give their college details (department, section, block, floor, roll number and mobile number) when they create an account; a student whose details are missing is asked for them once after signing in, and can edit them later from the user menu. Roll numbers are unique. Student accounts created before this feature are given mock details automatically when the backend starts.

**"Port 8080 was already in use"**: another program (often a local nginx or an old backend run) is holding the port. Find it with `sudo ss -ltnp 'sport = :8080'` and stop it (for nginx: `sudo systemctl stop nginx`), then start the backend again. Or run on another port instead: add a line such as `SERVER_PORT=8090` to the `.env` file in the project root. The backend and the Vite dev proxy both read it, so restart both afterwards.
