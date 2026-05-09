# NAU Care Connect — Role-Based Dashboard Version

This version includes working role-based dashboards and backend controls for:

- Admin
- Peer Supporter
- Faculty
- Student / Member
- Selfcare / Psychologist / Psychiatrist specialist roles

## Important Setup

1. Open Supabase Dashboard.
2. Go to SQL Editor.
3. Run `database/schema.sql` fully.
4. Add your backend secrets in `backend/.env` using `backend/.env.example`.
5. Start backend:

```bash
cd backend
npm install
npm start
```

6. Open frontend using Live Server or any static server.

## Dashboard URLs

- Admin: `frontend/dashboard/admin.html`
- Peer Supporter: `frontend/dashboard/peer.html`
- Faculty: `frontend/dashboard/faculty.html`
- Student: `frontend/dashboard/student.html`
- Specialist roles: `frontend/dashboard/specialist.html`

Login automatically redirects users to the correct dashboard based on role.

## Included Features

### Admin Dashboard

- Total users KPI
- Students, faculty, peer supporters KPI
- Total requests KPI
- Pending, approved, hold, rejected, completed KPI
- High urgency requests KPI
- Feedback count KPI
- View all users
- Activate, deactivate, or block users
- View all applications/support requests
- Approve, hold, reject, complete requests
- Assign requests to peer/faculty/specialist users

### Peer Supporter Dashboard

- View peer-support applications
- View assigned cases
- Approve peer requests
- Hold peer requests
- Reject peer requests
- Complete assigned requests
- View limited student data required for support
- View session notes related to visible requests only

### Faculty Dashboard

- View student wellbeing applications
- View student role-based data with limited access
- Hold or escalate/manage visible requests
- View appointments and related records

### Student Dashboard

- View own requests
- View own appointments
- View visible session notes
- View resources
- Track request status

## Protected Roles

Admin, peer, selfcare, psychologist, and psychiatrist registrations are restricted by approved email list in the `role_access_emails` table or backend `.env` allowed email variables.


## Fix: Profile not found after login
If an older user can login but sees `Profile not found. Please contact admin.`, run:

```sql
-- database/repair_existing_profiles.sql
update public.profiles p
set auth_user_id = u.id
from auth.users u
where lower(p.email) = lower(u.email)
  and (p.auth_user_id is null or p.auth_user_id <> u.id);

notify pgrst, 'reload schema';
```

This version also auto-repairs the profile link on login when the profile email matches the authenticated email.
"# Nau-care-connect" 
