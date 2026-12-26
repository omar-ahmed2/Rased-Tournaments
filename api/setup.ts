import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";

// ===== helpers (self-contained: Vercel doesn't bundle relative imports here) =====
type SqlRow = Record<string, any>;

function conn(): string {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
  if (!url) throw new Error("DATABASE_URL is not set");
  return url;
}

async function sql<T = SqlRow>(query: string, params: any[] = []): Promise<T[]> {
  const c = conn();
  const host = new URL(c).host;
  const res = await fetch(`https://${host}/sql`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Neon-Connection-String": c,
      "Neon-Raw-Text-Output": "true",
      "Neon-Array-Mode": "false",
    },
    body: JSON.stringify({ query, params }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`db ${res.status}: ${text.slice(0, 300)}`);
  const data = JSON.parse(text) as { rows?: T[] };
  return (data.rows || []) as T[];
}

async function sqlOne<T = SqlRow>(query: string, params: any[] = []): Promise<T | null> {
  const rows = await sql<T>(query, params);
  return rows.length ? rows[0] : null;
}

const SESSION_COOKIE = "rased_session";
const SESSION_DAYS = 30;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function setSessionCookie(res: any, token: string) {
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`);
}

function clearSessionCookie(res: any) {
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}

async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await sql(
    `insert into sessions (user_id, token_hash, expires_at) values ($1, $2, now() + ($3 || ' days')::interval)`,
    [userId, hashToken(token), String(SESSION_DAYS)]
  );
  return token;
}

async function destroySession(token: string) {
  if (!token) return;
  await sql(`delete from sessions where token_hash = $1`, [hashToken(token)]);
}

type SessionUser = {
  id: string;
  email: string;
  username: string | null;
  fullName: string;
  role: "admin" | "user";
  mustChangePassword: boolean;
};

async function currentUser(req: any): Promise<SessionUser | null> {
  const token = parseCookies(req.headers?.cookie)[SESSION_COOKIE];
  if (!token) return null;
  const row = await sqlOne(
    `select u.id, u.email, u.username, u.full_name, u.role, u.must_change_password, u.disabled
       from sessions s join app_users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)]
  );
  if (!row || row.disabled) return null;
  return {
    id: row.id,
    email: row.email,
    username: row.username ?? null,
    fullName: row.full_name,
    role: row.role === "admin" ? "admin" : "user",
    mustChangePassword: !!row.must_change_password,
  };
}

async function requireUser(req: any, res: any): Promise<SessionUser | null> {
  const user = await currentUser(req);
  if (!user) {
    res.status(401).json({ error: "unauthorized" });
    return null;
  }
  return user;
}

async function requireAdmin(req: any, res: any): Promise<SessionUser | null> {
  const user = await requireUser(req, res);
  if (!user) return null;
  if (user.role !== "admin") {
    res.status(403).json({ error: "forbidden" });
    return null;
  }
  return user;
}

function readBody(req: any): any {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body || "{}");
    } catch {
      return {};
    }
  }
  return req.body;
}

function noStore(res: any) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
}

const scryptAsync = promisify(scryptCb) as (pw: string, salt: Buffer, keylen: number) => Promise<Buffer>;

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = (stored || "").split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  const key = await scryptAsync(password, salt, expected.length);
  return key.length === expected.length && timingSafeEqual(key, expected);
}


const ADMIN_EMAIL = "omar@gmail.com";
const ADMIN_NAME = "عمر";
const ADMIN_USERNAME = "omar";
// scrypt hash لكلمة السر اللي عمر اختارها. الباسورد نفسه مش مكتوب في الكود.
const ADMIN_PASSWORD_HASH = "scrypt$a0fb760aa8e3aea2a42ecca5151f7dea$cc913610979c731cfd2b19272f9215d6d6cde502b40d3950673b15400b90eb3a6e4f4e372af8af3a7d9fd5848d58c19a1ed6e1fde0f225c3d60388ebb578c4d7";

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
create index if not exists match_events_player_idx on match_events (player_id);`;

export default async function handler(req: any, res: any) {
  noStore(res);
  if (req.method !== "POST" && req.method !== "GET") return res.status(405).json({ error: "method_not_allowed" });
  try {
    await sql(SCHEMA);
    const count = await sqlOne<{ n: number }>("select count(*)::int as n from app_users");
    if (count && count.n > 0) {
      return res.status(409).json({ ok: true, already_initialized: true, users: count.n });
    }
    const admin = await sqlOne(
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
