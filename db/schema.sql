-- راصد · نظام بطولات الكويرة — مخطط قاعدة البيانات (Postgres / Neon)
-- المرحلة 1: الحسابات، البطولات، الفرق، اللاعيبة، الماتشات، الأحداث.
-- الصلاحيات بتتنفذ في طبقة الـ API، مش في سياسات قاعدة البيانات.

create extension if not exists pgcrypto;

-- ============ الحسابات ============
-- الحسابات بتتعمل من الأدمن بس. مفيش تسجيل ذاتي.
create table if not exists app_users (
  id                    uuid primary key default gen_random_uuid(),
  email                 text not null unique,
  username              text unique,
  full_name             text not null,
  role                  text not null default 'user' check (role in ('admin', 'user')),
  password_hash         text not null,
  must_change_password  boolean not null default true,
  disabled              boolean not null default false,
  created_at            timestamptz not null default now()
);

create unique index if not exists app_users_email_lower_idx on app_users (lower(email));
create unique index if not exists app_users_username_lower_idx on app_users (lower(username)) where username is not null;

-- جلسات الدخول: التوكن الخام في الكوكي، وهنا بنخزن هاش SHA-256 بس.
create table if not exists sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references app_users(id) on delete cascade,
  token_hash  text not null unique,
  created_at  timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at  timestamptz not null
);

create index if not exists sessions_user_idx on sessions (user_id);
create index if not exists sessions_expires_idx on sessions (expires_at);

-- ============ البطولات ============
create table if not exists tournaments (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  status      text not null default 'active' check (status in ('draft', 'active', 'ended')),
  pitches     text[] not null default '{}',
  created_by  uuid references app_users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists tournaments_status_idx on tournaments (status, created_at desc);

-- المستخدم مايشوفش غير البطولات اللي هو عضو فيها.
create table if not exists memberships (
  user_id       uuid not null references app_users(id) on delete cascade,
  tournament_id uuid not null references tournaments(id) on delete cascade,
  added_by      uuid references app_users(id) on delete set null,
  created_at    timestamptz not null default now(),
  primary key (user_id, tournament_id)
);

create index if not exists memberships_tournament_idx on memberships (tournament_id);

-- ============ الفرق واللاعيبة ============
create table if not exists teams (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  name          text not null,
  owner_id      uuid not null references app_users(id) on delete cascade,
  created_at    timestamptz not null default now()
);

create index if not exists teams_tournament_idx on teams (tournament_id);
create index if not exists teams_owner_idx on teams (owner_id);

-- الترقيم في الماتش: الفريق الأول 1–7 والتاني 8–14. هنا رقم اللاعب جوه فريقه 1..7.
create table if not exists players (
  id             uuid primary key default gen_random_uuid(),
  team_id        uuid not null references teams(id) on delete cascade,
  name           text not null,
  roster_number  integer not null check (roster_number between 1 and 7),
  created_at     timestamptz not null default now(),
  unique (team_id, roster_number)
);

create index if not exists players_team_idx on players (team_id);

-- ============ الماتشات ============
-- created_by = «مين مسؤول الماتش». مفيش جدولة ولا ماتشات جاية.
create table if not exists matches (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  pitch         text not null,
  team_a_id     uuid not null references teams(id) on delete restrict,
  team_b_id     uuid not null references teams(id) on delete restrict,
  created_by    uuid not null references app_users(id) on delete cascade,
  status        text not null default 'live' check (status in ('live', 'finished')),
  score_a       integer not null default 0,
  score_b       integer not null default 0,
  clock_seconds integer not null default 0,
  started_at    timestamptz not null default now(),
  ended_at      timestamptz,
  created_at    timestamptz not null default now(),
  check (team_a_id <> team_b_id)
);

create index if not exists matches_tournament_idx on matches (tournament_id, status);
create index if not exists matches_created_by_idx on matches (created_by, status);

-- كل حدث بساعته وبالكلام اللي اتسمع تحته. الإحصائيات بتتحسب من هنا.
create table if not exists match_events (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references matches(id) on delete cascade,
  player_id  uuid references players(id) on delete set null,
  side       text not null check (side in ('a', 'b')),
  type       text not null check (type in (
               'goal', 'assist', 'defense', 'save', 'penalty_save',
               'penalty_miss', 'own_goal', 'conceded')),
  minute     integer,
  clock      text,
  raw_text   text,
  ai_status  text not null default 'recorded' check (ai_status in ('queued', 'recorded', 'failed')),
  created_at timestamptz not null default now()
);

create index if not exists match_events_match_idx on match_events (match_id, created_at);
create index if not exists match_events_player_idx on match_events (player_id);
