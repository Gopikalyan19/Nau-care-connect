-- =========================================================
-- REPAIR EXISTING PROFILE LINK ISSUE
-- Use this only if login says: "Profile not found"
-- It links existing profiles to Supabase Auth users by matching email.
-- =========================================================

update public.profiles p
set auth_user_id = u.id
from auth.users u
where lower(p.email) = lower(u.email)
  and (p.auth_user_id is null or p.auth_user_id <> u.id);

notify pgrst, 'reload schema';
