-- lockd. Cross-Device Supabase Schema (Windows, Android, iPad)
-- Intended for explicit owner-authorized sync with Row-Level Security enabled.

create table if not exists lockd_profiles (
  id text primary key,
  owner_id uuid references auth.users(id),
  nickname text not null default '',
  academic_level text not null default '',
  upcoming_exams jsonb not null default '[]'::jsonb,
  academic_targets jsonb not null default '[]'::jsonb,
  dream_universities jsonb not null default '[]'::jsonb,
  career_ambitions text not null default '',
  bedtime text not null default '23:00',
  connected_devices jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists lockd_subjects (
  id text primary key,
  owner_id uuid references auth.users(id),
  name text not null,
  accent text not null default 'purple',
  exam_name text not null default '',
  exam_date text not null default '',
  target_hours double precision not null default 20,
  created_at timestamptz not null default now()
);

create table if not exists lockd_chapters (
  id text primary key,
  owner_id uuid references auth.users(id),
  subject_id text references lockd_subjects(id) on delete cascade,
  title text not null,
  status text not null default 'not_started',
  notes text not null default '',
  estimated_minutes integer not null default 90,
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists lockd_study_blocks (
  id text primary key,
  owner_id uuid references auth.users(id),
  schedule_date text not null,
  block_type text not null default 'study',
  subject_id text,
  chapter_id text,
  subject_name text not null,
  chapter_title text not null default '',
  objective text not null default '',
  start_minutes integer not null,
  end_minutes integer not null,
  status text not null default 'planned',
  actual_minutes integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists lockd_device_sessions (
  device_id text primary key,
  owner_id uuid references auth.users(id),
  platform text not null, -- 'windows' | 'android' | 'ipad'
  mode text not null default 'idle',
  active_subject text not null default '',
  ends_at timestamptz,
  updated_at timestamptz not null default now()
);
