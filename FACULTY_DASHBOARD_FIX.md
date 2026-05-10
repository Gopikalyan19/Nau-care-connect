# Faculty Dashboard Fix

## What changed

The Faculty Dashboard is now designed as a faculty wellbeing/support portal, not a student-monitoring dashboard.

Faculty users can now:
- Submit confidential support requests.
- Request peer support, specialist consultation, self-care guidance, or faculty workplace concern support.
- View only their own support requests.
- View their own appointments and feedback flow.
- Access resources and their own profile.

Faculty users cannot:
- View student support requests.
- Update student request statuses.
- Add case notes as a coordinator.
- Access student lists or admin controls.

## Backend changes

`backend/controllers/dashboardController.js`
- Faculty request list is filtered by `user_id`.
- Faculty KPI counts use only faculty-owned requests.
- Faculty appointment count uses `user_id`.
- Faculty removed from privileged request-status handlers.
- Faculty permissions changed to support-seeker permissions.

## Frontend changes

`frontend/dashboard/faculty.html`
- Rebuilt as a faculty support request dashboard.
- Removed student-request coordination UI.
- Added faculty-specific request categories and concern types.

`frontend/assets/js/role-dashboard.js`
- Faculty removed from privileged dashboard actions.
- Faculty subtitle updated to support-seeker flow.
- Faculty no longer sees action buttons for student cases.

## Correct workflow

Faculty Login → Faculty Wellness Dashboard → Submit Support Request → Peer/Specialist/Admin Handles Case → Faculty Tracks Own Status
