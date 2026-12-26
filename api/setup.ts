// تهيئة أول مرة: بتنشئ الجداول وحساب الأدمن لو مفيش أي حساب لسه.
// بعد ما يبقى فيه حساب واحد، الشغلة دي بتقفل نفسها.
import { sql, sqlOne } from "./_lib/db";

const ADMIN_EMAIL = "omar@gmail.com";
const ADMIN_NAME = "عمر";
const ADMIN_USERNAME = "omar";
// scrypt hash لكلمة السر اللي عمر اختارها. الباسورد نفسه مش مكتوب في الكود.
const ADMIN_PASSWORD_HASH = "scrypt$fe702380b58675a5ebacca0a8c1a71f3$cf7753f05a0769ac78b7a5bfa1d37bf171b75d690823c823b9916f10f5032ef57e2d829c16ea6cf1634cd1f1fd020b149977ca94f1f8bd13791f97e76b5a1887";

const SCHEMA = String.raw`
create extension if not exists pgcrypto;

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

create table if not exists tournaments (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  status      text not null default 'active' check (status in ('draft', 'active', 'ended')),
  pitches     text[] not null default '{}',
  created_by  uuid references app_users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists tournaments_status_idx on tournaments (status, created_at desc);

create table if not exists memberships (
  user_id       uuid not null references app_users(id) on delete cascade,
  tournament_id uuid not null references tournaments(id) on delete cascade,
  added_by      uuid references app_users(id) on delete set null,
  created_at    timestamptz not null default now(),
  primary key (user_id, tournament_id)
);

create index if not exists memberships_tournament_idx on memberships (tournament_id);

create table if not exists teams (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  name          text not null,
  owner_id      uuid not null references app_users(id) on delete cascade,
  created_at    timestamptz not null default now()
);

create index if not exists teams_tournament_idx on teams (tournament_id);
create index if not exists teams_owner_idx on teams (owner_id);

create table if not exists players (
  id             uuid primary key default gen_random_uuid(),
  team_id        uuid not null references teams(id) on delete cascade,
  name           text not null,
  roster_number  integer not null check (roster_number between 1 and 7),
  created_at     timestamptz not null default now(),
  unique (team_id, roster_number)
);

create index if not exists players_team_idx on players (team_id);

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
`;

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "POST" && req.method !== "GET") {
    return res.status(405).json({ error: "method_not_allowed" });
  }
  try {
    await sql(SCHEMA);
    const count = await sqlOne<{ n: number }>("select count(*)::int as n from app_users");
    if (count && count.n > 0) {
      return res.status(409).json({ ok: true, already_initialized: true, users: count.n });
    }
    const admin = await sqlOne<{ id: string }>(
      "insert into app_users (email, username, full_name, role, password_hash, must_change_password) values ($1,$2,$3,'admin',$4,false) on conflict (email) do nothing returning id",
      [ADMIN_EMAIL, ADMIN_USERNAME, ADMIN_NAME, ADMIN_PASSWORD_HASH]
    );
    const after = await sqlOne<{ n: number }>("select count(*)::int as n from app_users");
    return res.status(200).json({ ok: true, admin_created: !!admin, users: after?.n ?? null });
  } catch (e: any) {
    console.error("[setup]", e?.message || e);
    return res.status(500).json({ error: "server_error", detail: String(e?.message || e).slice(0, 200) });
  }
}
