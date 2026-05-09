-- =========================================================
-- CARE CONNECT APPLICATION FORM UPGRADE
-- Run this if your existing database is already created and you do not want to reset data.
-- It adds the missing fields and expands request categories.
-- =========================================================

alter table support_requests
add column if not exists requested_for text;

alter table support_requests
alter column category type text;

alter table support_requests
drop constraint if exists support_requests_category_check;

alter table support_requests
add constraint support_requests_category_check
check (category in ('peer','selfcare','psychologist','psychiatrist','faculty_concern','academic_support','other'));

notify pgrst, 'reload schema';
