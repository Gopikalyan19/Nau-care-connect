# NAU Care Connect — Full Functional Role-Based Dashboard

This is the cleaned final ZIP version of NAU Care Connect with responsive frontend pages, Node.js backend APIs, Supabase database schema, role-based dashboards, authentication, request tracking, assignment, appointments, resources, feedback, and admin controls.

## Included Roles

- Admin
- Student / Member
- Faculty
- Peer Supporter
- Selfcare Specialist
- Psychologist
- Psychiatrist

## Core Features

- Responsive Tailwind CSS frontend
- Login and registration
- Role-based dashboard redirect
- JWT authentication
- Protected API routes
- Role-based access control
- Student/member support request submission
- Admin request approval, hold, reject, assignment, completion
- Specialist/peer/faculty dashboards
- User status management
- Appointment management
- Session notes support
- Self-care plans support
- Resources section
- Feedback table support
- Supabase PostgreSQL schema
- Clean packaging without `node_modules`

## Setup Steps

### 1. Database

Open Supabase SQL Editor and run:

```sql
-- database/schema.sql
```

Use `database/full_reset_schema.sql` only when you intentionally want to reset everything.

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Fill your real values in `backend/.env`:

```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
JWT_SECRET=
FRONTEND_URL=http://127.0.0.1:5500
```

### 3. Frontend

Open `frontend/index.html` using VS Code Live Server or any static server.

For local testing, default backend API is:

```txt
http://localhost:5000/api
```

To change it, edit:

```txt
frontend/assets/js/config.js
```

## Dashboard URLs

- Admin: `frontend/dashboard/admin.html`
- Student: `frontend/dashboard/student.html`
- Member: `frontend/dashboard/user.html`
- Faculty: `frontend/dashboard/faculty.html`
- Peer: `frontend/dashboard/peer.html`
- Specialist: `frontend/dashboard/specialist.html`

Login redirects users automatically based on role.

## Protected Role Registration

The following roles should not be open to public registration unless the email is approved:

- admin
- peer
- selfcare
- psychologist
- psychiatrist

You can approve emails in either:

1. `role_access_emails` table, or
2. `.env` variables such as `ALLOWED_ADMIN_EMAILS`, `ALLOWED_PEER_EMAILS`, etc.

## Important Security Note

Do not upload real `.env` files or Supabase service role keys to GitHub. This final ZIP contains only placeholders.

## Validation

Backend JavaScript files were syntax-checked with Node. Frontend JS files were also syntax-checked.
