# Campus Pulse
Backend (Java 17, Spring Boot 4, H2): `cd backend && mvn spring-boot:run`  → http://localhost:8080
Frontend (React + Vite): `cd frontend && npm install && npm run dev` → http://localhost:5173
H2 console: http://localhost:8080/h2-console  (jdbc:h2:file:./data/campuspulse)

Before starting the backend, set `CAMPUSPULSE_ADMIN_USER` and `CAMPUSPULSE_ADMIN_PASS` in your environment. Use a strong, unique password and do not commit it. For PowerShell:

```powershell
$env:CAMPUSPULSE_ADMIN_USER = "admin"
$env:CAMPUSPULSE_ADMIN_PASS = "replace-with-a-strong-unique-password"
cd backend
mvn spring-boot:run
```

To access the admin dashboard, open the app, select **Admin** on the sign-in screen, and use the username and password configured in those environment variables. Admins get a separate issue-management dashboard with status controls and issue deletion; student and staff accounts use the Student / Staff sign-in option.

The Admin dashboard includes an in-app notification bell for new complaints, high/critical complaints, and complaint status changes. Notifications are stored in the local H2 database, refresh automatically while an Admin is signed in, and are removed when their associated complaint is deleted. No email or push notifications are sent.

Student and Staff accounts use a username and password. Email is not collected, and password recovery by email is not enabled.
