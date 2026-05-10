# NAU Care Connect — Final Project Structure

## Frontend
- `frontend/index.html` — Landing page
- `frontend/pages/register.html` — Role-aware registration form
- `frontend/pages/login.html` — Login and auto-dashboard redirect
- `frontend/dashboard/student.html` — Student/member dashboard
- `frontend/dashboard/faculty.html` — Faculty dashboard
- `frontend/dashboard/peer.html` — Peer-support dashboard
- `frontend/dashboard/specialist.html` — Selfcare, psychologist and psychiatrist dashboard
- `frontend/dashboard/admin.html` — Admin control dashboard
- `frontend/assets/js/config.js` — API URL config
- `frontend/assets/js/api.js` — API client, auth helpers, logout
- `frontend/assets/js/role-dashboard.js` — Dashboard rendering, KPIs, tables, actions

## Backend
- `backend/server.js` — Express server and API routing
- `backend/routes/` — API route files
- `backend/controllers/` — Business logic
- `backend/middleware/` — JWT and role guards
- `backend/config/supabaseClient.js` — Supabase service client

## Database
- `database/schema.sql` — Full reset schema
- `database/rls-policies.sql` — Optional RLS policies
- `database/repair_existing_profiles.sql` — Profile linking repair

## Roles Supported
- student
- member
- faculty
- peer
- selfcare
- psychologist
- psychiatrist
- admin

## Main Role Flow
1. User registers.
2. Backend validates required fields by role.
3. Restricted roles are checked against approved email lists.
4. User logs in.
5. JWT token and profile are stored locally.
6. Frontend redirects user to correct dashboard.
7. Dashboard loads only role-allowed data.
