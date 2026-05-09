-- =========================================================
-- NAU CARE CONNECT - FULL WORKABLE SUPABASE POSTGRES SCHEMA
-- Version: fixed-registration-no-rls-block
-- Run this whole file in Supabase SQL Editor.
-- WARNING: This resets app tables. Backup first if you have data.
-- =========================================================

create extension if not exists "pgcrypto";

-- Drop old app tables safely
drop table if exists feedback cascade;
drop table if exists resources cascade;
drop table if exists selfcare_plans cascade;
drop table if exists session_notes cascade;
drop table if exists appointments cascade;
drop table if exists support_requests cascade;
drop table if exists role_access_emails cascade;
drop table if exists profiles cascade;

-- =========================================================
-- PROFILES
-- =========================================================
create table profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete cascade,

  full_name text not null,
  email text unique not null,
  phone text not null,
  role text not null check (role in ('student','faculty','member','peer','selfcare','psychologist','psychiatrist','admin')),

  college text,
  college_name text generated always as (college) stored,
  department text,
  college_id text,
  faculty_id text,

  dob date,
  age int check (age is null or (age >= 5 and age <= 100)),
  gender text check (gender is null or gender in ('female','male','non-binary','prefer-not-to-say','other')),
  aadhar_no text,

  city text,
  state text,
  pincode text,
  nationality text default 'Indian',
  address text,

  status text default 'active' check (status in ('active','inactive','blocked')),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),

  constraint student_required_fields check (
    role <> 'student' or (
      college_id is not null and college is not null and department is not null and
      dob is not null and age is not null and gender is not null and aadhar_no is not null and
      city is not null and state is not null and pincode is not null and nationality is not null
    )
  ),
  constraint faculty_required_fields check (
    role <> 'faculty' or (
      faculty_id is not null and college is not null and department is not null and
      dob is not null and age is not null and gender is not null and
      city is not null and state is not null and pincode is not null and nationality is not null
    )
  ),
  constraint aadhar_12_digits check (aadhar_no is null or aadhar_no ~ '^[0-9]{12}$'),
  constraint pincode_6_digits check (pincode is null or pincode ~ '^[0-9]{6}$')
);

-- =========================================================
-- PROTECTED ROLE EMAILS
-- Add admin / peer / selfcare / doctor emails here.
-- =========================================================
create table role_access_emails (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role text not null check (role in ('peer','selfcare','psychologist','psychiatrist','admin')),
  is_active boolean default true,
  notes text,
  created_at timestamptz default now(),
  unique (email, role)
);

-- Replace these sample emails with your real allowed emails.
insert into role_access_emails (email, role, notes) values
('admin@innerwhispers.in', 'admin', 'Main approved admin'),
('peer1@innerwhispers.in', 'peer', 'Approved peer supporter')
on conflict (email, role) do nothing;

-- =========================================================
-- SUPPORT REQUESTS
-- =========================================================
create table support_requests (
  id uuid primary key default gen_random_uuid(),
  request_code text unique not null,
  user_id uuid not null references profiles(id) on delete cascade,
  category text not null check (category in ('peer','selfcare','psychologist','psychiatrist','faculty_concern','academic_support','other')),
  concern_type text not null default 'general',
  requested_for text,
  description text not null,
  preferred_date date not null,
  preferred_time time not null,
  mode text default 'online' check (mode in ('online','offline')),
  urgency_level text default 'low' check (urgency_level in ('low','medium','high')),
  status text default 'submitted' check (status in ('submitted','approved','on_hold','rejected','assigned','scheduled','completed','closed','cancelled')),
  admin_remarks text,
  last_action_by uuid references profiles(id) on delete set null,
  last_action_at timestamptz,
  assigned_to uuid references profiles(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- APPOINTMENTS
-- =========================================================
create table appointments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references support_requests(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  assigned_to uuid references profiles(id) on delete set null,
  appointment_date date not null,
  appointment_time time not null,
  meeting_link text,
  location text,
  status text default 'scheduled' check (status in ('scheduled','completed','cancelled')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- SESSION NOTES
-- =========================================================
create table session_notes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references support_requests(id) on delete cascade,
  added_by uuid references profiles(id) on delete set null,
  note_type text not null check (note_type in ('peer','selfcare','doctor','admin')),
  summary text not null,
  risk_level text default 'low' check (risk_level in ('low','medium','high')),
  follow_up_required boolean default false,
  follow_up_date date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- SELFCARE PLANS
-- =========================================================
create table selfcare_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  assigned_by uuid references profiles(id) on delete set null,
  plan_title text not null,
  plan_duration text not null default '7 days',
  daily_activity text not null,
  goal text not null,
  status text default 'active' check (status in ('active','completed','cancelled')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- RESOURCES
-- =========================================================
create table resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  resource_type text not null default 'article' check (resource_type in ('article','pdf','video','audio','worksheet')),
  file_url text,
  description text,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- FEEDBACK
-- =========================================================
create table feedback (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references support_requests(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  rating int not null check (rating >= 1 and rating <= 5),
  feedback_text text,
  created_at timestamptz default now()
);

-- =========================================================
-- UPDATED_AT TRIGGER
-- =========================================================
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger profiles_set_updated_at before update on profiles for each row execute function set_updated_at();
create trigger support_requests_set_updated_at before update on support_requests for each row execute function set_updated_at();
create trigger appointments_set_updated_at before update on appointments for each row execute function set_updated_at();
create trigger session_notes_set_updated_at before update on session_notes for each row execute function set_updated_at();
create trigger selfcare_plans_set_updated_at before update on selfcare_plans for each row execute function set_updated_at();
create trigger resources_set_updated_at before update on resources for each row execute function set_updated_at();

-- =========================================================
-- INDEXES
-- =========================================================
create index idx_profiles_auth_user_id on profiles(auth_user_id);
create index idx_profiles_email on profiles(email);
create index idx_profiles_role on profiles(role);
create index idx_profiles_college_id on profiles(college_id);
create index idx_profiles_faculty_id on profiles(faculty_id);
create index idx_role_access_emails_email_role on role_access_emails(email, role);
create index idx_support_requests_user_id on support_requests(user_id);
create index idx_support_requests_assigned_to on support_requests(assigned_to);
create index idx_support_requests_category on support_requests(category);
create index idx_support_requests_status on support_requests(status);
create index idx_appointments_user_id on appointments(user_id);
create index idx_appointments_assigned_to on appointments(assigned_to);
create index idx_session_notes_request_id on session_notes(request_id);
create index idx_selfcare_plans_user_id on selfcare_plans(user_id);
create index idx_feedback_request_id on feedback(request_id);

-- =========================================================
-- IMPORTANT FOR THIS BACKEND VERSION
-- RLS is disabled on app tables to avoid registration/profile insert errors.
-- Access protection is handled by backend JWT + role middleware.
-- Do not expose the service role key in frontend code.
-- =========================================================
alter table profiles disable row level security;
alter table role_access_emails disable row level security;
alter table support_requests disable row level security;
alter table appointments disable row level security;
alter table session_notes disable row level security;
alter table selfcare_plans disable row level security;
alter table resources disable row level security;
alter table feedback disable row level security;

notify pgrst, 'reload schema';
