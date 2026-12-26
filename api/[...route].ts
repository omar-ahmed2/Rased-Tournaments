import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";

// كل الـ API بتاع راصد في دالة واحدة (حد Hobby: ١٢ دالة كحد أقصى).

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
      "Neon-Array-Mode": "false",
    },
    body: JSON.stringify(params.length ? { query, params } : { query }),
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
  if (!row || toBool(row.disabled)) return null;
  return {
    id: row.id,
    email: row.email,
    username: row.username ?? null,
    fullName: row.full_name,
    role: row.role === "admin" ? "admin" : "user",
    mustChangePassword: toBool(row.must_change_password),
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

function toBool(v: any): boolean {
  return v === true || v === "true" || v === "t" || v === 1;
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
  pitch         text,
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

alter table match_events drop constraint if exists match_events_type_check;
alter table match_events add constraint match_events_type_check check (type in (
  'goal', 'assist', 'defense', 'save', 'penalty_save',
  'penalty_miss', 'own_goal', 'conceded', 'penalty_goal'));

create index if not exists match_events_match_idx on match_events (match_id, created_at);
create index if not exists match_events_player_idx on match_events (player_id);

alter table matches alter column pitch drop not null;`;

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  const rec = loginAttempts.get(key);
  if (!rec || rec.resetAt < now) {
    loginAttempts.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return false;
  }
  rec.count += 1;
  return rec.count > 12;
}

async function handleLogin(req: any, res: any) {
  const body = readBody(req);
  const identifier = String(body.identifier || "").trim();
  const password = String(body.password || "");
  if (!identifier || !password) return res.status(400).json({ error: "missing_fields" });

  const ip = String(req.headers?.["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (rateLimited(`${ip}:${identifier.toLowerCase()}`)) return res.status(429).json({ error: "too_many_attempts" });

  const row = await sqlOne(
    `select id, email, username, full_name, role, password_hash, must_change_password, disabled
       from app_users where lower(email) = lower($1) or lower(username) = lower($1) limit 1`,
    [identifier]
  );
  const ok = row ? await verifyPassword(password, row.password_hash) : false;
  if (!row || !ok || toBool(row.disabled)) return res.status(401).json({ error: "invalid_credentials" });

  const token = await createSession(row.id);
  setSessionCookie(res, token);
  return res.status(200).json({
    user: {
      id: row.id,
      email: row.email,
      username: row.username,
      fullName: row.full_name,
      role: row.role,
      mustChangePassword: toBool(row.must_change_password),
    },
  });
}

async function handleLogout(req: any, res: any) {
  const token = parseCookies(req.headers?.cookie)[SESSION_COOKIE];
  await destroySession(token || "");
  clearSessionCookie(res);
  return res.status(200).json({ ok: true });
}

async function handleMe(req: any, res: any) {
  const user = await currentUser(req);
  return res.status(200).json({ user });
}

async function handleAdminUsers(req: any, res: any) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  if (req.method === "GET") {
    const rows = await sql(
      `select u.id, u.email, u.username, u.full_name, u.role, u.disabled, u.created_at,
              (select count(*)::int from matches m where m.created_by = u.id) as matches_count,
              coalesce((select json_agg(json_build_object('id', t.id, 'name', t.name) order by t.name)
                          from memberships mb join tournaments t on t.id = mb.tournament_id
                         where mb.user_id = u.id), '[]'::json) as tournaments
         from app_users u order by u.created_at asc`
    );
    return res.status(200).json({ users: rows });
  }

  if (req.method === "POST") {
    const body = readBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const fullName = String(body.fullName || "").trim();
    const username = body.username ? String(body.username).trim().toLowerCase() : null;
    const password = String(body.password || "");
    const role = body.role === "admin" ? "admin" : "user";
    const memberIds: string[] = Array.isArray(body.tournamentIds) ? body.tournamentIds.map(String) : [];
    if (!email || !fullName || password.length < 6) return res.status(400).json({ error: "missing_fields" });

    const passwordHash = await hashPassword(password);
    const created = await sqlOne(
      `insert into app_users (email, username, full_name, role, password_hash, must_change_password)
       values ($1, $2, $3, $4, $5, true)
       returning id, email, username, full_name, role, disabled, created_at`,
      [email, username, fullName, role, passwordHash]
    );
    for (const tid of memberIds) {
      await sql(`insert into memberships (user_id, tournament_id, added_by) values ($1, $2, $3) on conflict do nothing`, [
        created!.id,
        tid,
        admin.id,
      ]);
    }
    return res.status(201).json({ user: created });
  }

  if (req.method === "PATCH") {
    const body = readBody(req);
    const id = String(body.id || "");
    if (!id) return res.status(400).json({ error: "missing_fields" });
    if (typeof body.disabled === "boolean") {
      await sql(`update app_users set disabled = $2 where id = $1 and id <> $3`, [id, body.disabled, admin.id]);
      if (body.disabled) await sql(`delete from sessions where user_id = $1`, [id]);
    }
    if (body.password) {
      const pw = String(body.password);
      if (pw.length < 6) return res.status(400).json({ error: "weak_password" });
      const passwordHash = await hashPassword(pw);
      await sql(`update app_users set password_hash = $2, must_change_password = true where id = $1`, [id, passwordHash]);
      await sql(`delete from sessions where user_id = $1`, [id]);
    }
    const updated = await sqlOne(
      `select id, email, username, full_name, role, disabled, created_at from app_users where id = $1`,
      [id]
    );
    return res.status(200).json({ user: updated });
  }

  if (req.method === "DELETE") {
    const id = String(req.query?.id || "");
    if (!id) return res.status(400).json({ error: "missing_fields" });
    if (id === admin.id) return res.status(400).json({ error: "cannot_delete_self" });
    await sql(`delete from app_users where id = $1`, [id]);
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: "method_not_allowed" });
}

async function handleTournaments(req: any, res: any) {
  const user = await requireUser(req, res);
  if (!user) return;
  const isAdmin = user.role === "admin";

  const selectList = `select t.id, t.name, t.status, t.created_at,
              (select count(*)::int from teams te where te.tournament_id = t.id) as teams_count,
              (select count(*)::int from matches m where m.tournament_id = t.id) as matches_count,
              (select count(*)::int from memberships mb where mb.tournament_id = t.id) as members_count,
              coalesce((select json_agg(json_build_object('id', u.id, 'name', u.full_name) order by u.full_name)
                          from memberships mb join app_users u on u.id = mb.user_id
                         where mb.tournament_id = t.id), '[]'::json) as members
         from tournaments t`;

  if (req.method === "GET") {
    const rows = isAdmin
      ? await sql(`${selectList} order by t.created_at desc`)
      : await sql(
          `${selectList} join memberships m on m.tournament_id = t.id and m.user_id = $1 order by t.created_at desc`,
          [user.id]
        );
    return res.status(200).json({ tournaments: rows, scope: isAdmin ? "all" : "member" });
  }

  if (req.method === "POST") {
    if (!isAdmin) return res.status(403).json({ error: "forbidden" });
    const body = readBody(req);
    const name = String(body.name || "").trim();
    const memberIds: string[] = Array.isArray(body.memberIds) ? body.memberIds.map(String) : [];
    if (!name) return res.status(400).json({ error: "missing_fields" });

    const t = await sqlOne(
      `insert into tournaments (name, status, created_by) values ($1, 'active', $2)
       returning id, name, status`,
      [name, user.id]
    );
    for (const uid of memberIds) {
      await sql(`insert into memberships (user_id, tournament_id, added_by) values ($1, $2, $3) on conflict do nothing`, [
        uid,
        t!.id,
        user.id,
      ]);
    }
    return res.status(201).json({ tournament: t });
  }

  if (req.method === "PATCH") {
    if (!isAdmin) return res.status(403).json({ error: "forbidden" });
    const body = readBody(req);
    const id = String(body.id || "");
    if (!id) return res.status(400).json({ error: "missing_fields" });
    if (body.status && ["draft", "active", "ended"].includes(String(body.status))) {
      await sql(`update tournaments set status = $2 where id = $1`, [id, body.status]);
    }
    if (Array.isArray(body.addMemberIds)) {
      for (const uid of body.addMemberIds.map(String)) {
        await sql(`insert into memberships (user_id, tournament_id, added_by) values ($1, $2, $3) on conflict do nothing`, [
          uid,
          id,
          user.id,
        ]);
      }
    }
    if (Array.isArray(body.removeMemberIds)) {
      for (const uid of body.removeMemberIds.map(String)) {
        await sql(`delete from memberships where user_id = $1 and tournament_id = $2`, [uid, id]);
      }
    }
    const row = await sqlOne(`${selectList} where t.id = $1`, [id]);
    return res.status(200).json({ tournament: row });
  }

  if (req.method === "DELETE") {
    if (!isAdmin) return res.status(403).json({ error: "forbidden" });
    const id = String(req.query?.id || "");
    if (!id) return res.status(400).json({ error: "missing_fields" });
    await sql(`delete from tournaments where id = $1`, [id]);
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: "method_not_allowed" });
}

async function handleTeams(req: any, res: any) {
  const user = await requireUser(req, res);
  if (!user) return;
  const isAdmin = user.role === "admin";

  const teamSelect = `select tm.id, tm.name, tm.owner_id, tm.tournament_id,
              u.full_name as owner_name,
              coalesce((select json_agg(json_build_object('id', p.id, 'name', p.name, 'rosterNumber', p.roster_number)
                                        order by p.roster_number)
                          from players p where p.team_id = tm.id), '[]'::json) as players
         from teams tm join app_users u on u.id = tm.owner_id`;

  const canSee = async (tournamentId: string) => {
    if (isAdmin) return true;
    const m = await sqlOne("select 1 as ok from memberships where user_id = $1 and tournament_id = $2", [
      user.id,
      tournamentId,
    ]);
    return !!m;
  };

  if (req.method === "GET") {
    const tournamentId = String(req.query?.tournamentId || "");
    if (!tournamentId) return res.status(400).json({ error: "missing_fields" });
    if (!(await canSee(tournamentId))) return res.status(403).json({ error: "forbidden" });
    const rows = await sql(`${teamSelect} where tm.tournament_id = $1 order by tm.created_at asc`, [tournamentId]);
    return res.status(200).json({ teams: rows });
  }

  if (req.method === "POST") {
    const body = readBody(req);
    const tournamentId = String(body.tournamentId || "");
    const name = String(body.name || "").trim();
    const players = Array.isArray(body.players) ? body.players : [];
    if (!tournamentId || !name) return res.status(400).json({ error: "missing_fields" });
    if (!isAdmin && !(await canSee(tournamentId))) return res.status(403).json({ error: "forbidden" });
    if (players.length < 5 || players.length > 7) return res.status(400).json({ error: "players_5_to_7" });

    const team = await sqlOne<{ id: string }>(
      `insert into teams (tournament_id, name, owner_id) values ($1, $2, $3) returning id`,
      [tournamentId, name, user.id]
    );
    for (let i = 0; i < players.length; i++) {
      const pl = players[i];
      await sql(`insert into players (team_id, name, roster_number) values ($1, $2, $3)`, [
        team!.id,
        String(pl.name || "").trim(),
        Number(pl.rosterNumber) || i + 1,
      ]);
    }
    const row = await sqlOne(`${teamSelect} where tm.id = $1`, [team!.id]);
    return res.status(201).json({ team: row });
  }

  if (req.method === "PATCH") {
    const body = readBody(req);
    const id = String(body.id || "");
    if (!id) return res.status(400).json({ error: "missing_fields" });
    const existing = await sqlOne<{ owner_id: string }>("select owner_id from teams where id = $1", [id]);
    if (!existing) return res.status(404).json({ error: "not_found" });
    if (!isAdmin && existing.owner_id !== user.id) return res.status(403).json({ error: "forbidden" });

    if (body.name) await sql("update teams set name = $2 where id = $1", [id, String(body.name).trim()]);
    if (Array.isArray(body.players)) {
      const players = body.players;
      if (players.length < 5 || players.length > 7) return res.status(400).json({ error: "players_5_to_7" });
      await sql("delete from players where team_id = $1", [id]);
      for (let i = 0; i < players.length; i++) {
        const pl = players[i];
        await sql(`insert into players (team_id, name, roster_number) values ($1, $2, $3)`, [
          id,
          String(pl.name || "").trim(),
          Number(pl.rosterNumber) || i + 1,
        ]);
      }
    }
    const row = await sqlOne(`${teamSelect} where tm.id = $1`, [id]);
    return res.status(200).json({ team: row });
  }

  return res.status(405).json({ error: "method_not_allowed" });
}

// Read-only detail for one match: the match header plus every recorded event.
// The admin gets this for any match; a player only for a match they created.
// Nothing here writes, so opening a match can never record on someone else's game.
async function handleMatchEvents(req: any, res: any) {
  const user = await requireUser(req, res);
  if (!user) return;
  if (req.method !== "GET") return res.status(405).json({ error: "method_not_allowed" });

  const url = String(req.url || "");
  const qs = new URLSearchParams(url.split("?")[1] || "");
  const matchId = String(qs.get("matchId") || "");
  if (!matchId) return res.status(400).json({ error: "missing_match" });

  const match = await sqlOne<any>(
    `select m.id, m.status, m.score_a, m.score_b, m.clock_seconds,
            m.created_by, m.started_at, m.ended_at,
            t.name as tournament,
            ta.name as team_a, tb.name as team_b,
            u.username as responsible
       from matches m
       join tournaments t on t.id = m.tournament_id
       join teams ta on ta.id = m.team_a_id
       join teams tb on tb.id = m.team_b_id
       left join app_users u on u.id = m.created_by
      where m.id = $1`,
    [matchId]
  );
  if (!match) return res.status(404).json({ error: "not_found" });
  if (user.role !== "admin" && String(match.created_by) !== String(user.id)) {
    return res.status(403).json({ error: "not_your_match" });
  }

  const events = await sql<any>(
    `select e.id, e.side, e.type, e.clock, e.minute, e.raw_text, e.ai_status, e.created_at,
            p.name as player_name
       from match_events e
       left join players p on p.id = e.player_id
      where e.match_id = $1
      order by e.created_at asc
      limit 300`,
    [matchId]
  );

  return res.status(200).json({ match, events });
}

async function handleMatches(req: any, res: any) {
  const user = await requireUser(req, res);
  if (!user) return;
  const isAdmin = user.role === "admin";

  if (req.method === "POST") {
    const body = readBody(req);
    const tournamentId = String(body.tournamentId || "");
    const teamAId = String(body.teamAId || "");
    const teamBId = String(body.teamBId || "");
    if (!tournamentId || !teamAId || !teamBId) return res.status(400).json({ error: "missing_fields" });
    if (teamAId === teamBId) return res.status(400).json({ error: "same_team" });

    const mine = await sqlOne<{ id: string }>("select id from teams where id = $1 and owner_id = $2", [teamAId, user.id]);
    if (!mine && !isAdmin) return res.status(403).json({ error: "team_a_must_be_yours" });
    const member = await sqlOne("select 1 as ok from memberships where user_id = $1 and tournament_id = $2", [
      user.id,
      tournamentId,
    ]);
    if (!member && !isAdmin) return res.status(403).json({ error: "not_a_member" });

    const created = await sqlOne(
      `insert into matches (tournament_id, team_a_id, team_b_id, created_by, status)
       values ($1, $2, $3, $4, 'live') returning id, started_at`,
      [tournamentId, teamAId, teamBId, user.id]
    );
    return res.status(201).json({ match: created });
  }

  if (req.method === "GET") {
    const rows = await sql(
      `select m.id, m.tournament_id, m.status, m.score_a, m.score_b, m.clock_seconds, m.started_at, m.ended_at,
              t.name as tournament, ta.name as team_a, tb.name as team_b,
              u.id as responsible_id, u.full_name as responsible
         from matches m
         join tournaments t on t.id = m.tournament_id
         join teams ta on ta.id = m.team_a_id
         join teams tb on tb.id = m.team_b_id
         join app_users u on u.id = m.created_by
        where ($1::boolean or m.created_by = $2)
        order by (m.status = 'live') desc, m.started_at desc
        limit 200`,
      [isAdmin, user.id]
    );
    return res.status(200).json({ matches: rows, scope: isAdmin ? "all" : "own" });
  }

  if (req.method === "PATCH") {
    const body = readBody(req);
    const matchId = String(body.matchId || "");
    const status = String(body.status || "finished");
    if (!matchId) return res.status(400).json({ error: "missing_match_id" });
    if (status !== "finished") return res.status(400).json({ error: "bad_status" });

    const own = await sqlOne<{ id: string }>(
      "select id from matches where id = $1 and ($2::boolean or created_by = $3)",
      [matchId, isAdmin, user.id]
    );
    if (!own) return res.status(403).json({ error: "not_your_match" });

    const num = (v: any) => {
      const n = parseInt(String(v ?? 0), 10);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    };
    const scoreA = num(body.scoreA);
    const scoreB = num(body.scoreB);
    const clockSeconds = num(body.clockSeconds);

    const updated = await sqlOne(
      `update matches
          set status = 'finished', score_a = $2, score_b = $3, clock_seconds = $4, ended_at = now()
        where id = $1
        returning id, status, score_a, score_b, clock_seconds, ended_at`,
      [matchId, scoreA, scoreB, clockSeconds]
    );

    const STAT_TO_TYPE: Record<string, string> = {
      goals: "goal",
      assists: "assist",
      def_con: "defense",
      normal_saves: "save",
      penalty_saves: "penalty_save",
      penalty_miss: "penalty_miss",
      own_goal: "own_goal",
      goal_cons: "conceded",
      penalty_goal: "penalty_goal",
    };
    const rawEvents = Array.isArray(body.events) ? body.events.slice(0, 300) : [];
    const rows: any[] = [];
    for (const ev of rawEvents) {
      const clock = String(ev?.timestamp || "").slice(0, 16);
      const rawText = String(ev?.explanation || ev?.transcription || "").slice(0, 2000);
      const updates = Array.isArray(ev?.updates) ? ev.updates : [];
      for (const u of updates) {
        const type = STAT_TO_TYPE[String(u?.stat || "")];
        const side = u?.team === "B" ? "b" : "a";
        if (!type || !Number(u?.change)) continue;
        rows.push({ type, side, clock, rawText, playerName: String(u?.playerName || "") });
      }
      if (updates.length === 0 && rawText) rows.push({ type: "goal", side: "a", clock, rawText });
    }
    for (const row of rows.slice(0, 500)) {
      let playerId: string | null = null;
      if (row.playerName) {
        const found = await sqlOne<{ id: string }>(
          `select p.id from players p
             join matches m on m.id = $2
            where p.name = $1 and p.team_id in (m.team_a_id, m.team_b_id)
            limit 1`,
          [row.playerName, matchId]
        );
        playerId = found?.id ?? null;
      }
      await sql(
        `insert into match_events (match_id, player_id, side, type, clock, raw_text, ai_status)
         values ($1, $2, $3, $4, $5, $6, 'recorded')`,
        [matchId, playerId, row.side, row.type, row.clock || null, row.rawText || null]
      );
    }

    return res.status(200).json({ match: updated, events: rows.length });
  }

  return res.status(405).json({ error: "method_not_allowed" });
}

async function handleLeaderboard(req: any, res: any) {
  const user = await requireUser(req, res);
  if (!user) return;
  // الترتيب للأدمن بس، ومش بس في الواجهة: الـ API نفسه بيرفض أي حد تاني.
  if (user.role !== "admin") return res.status(403).json({ error: "forbidden" });
  if (req.method !== "GET") return res.status(405).json({ error: "method_not_allowed" });

  const url = String(req.url || "");
  const qs = new URLSearchParams(url.split("?")[1] || "");
  const tournamentId = String(qs.get("tournamentId") || "");


  const tournaments = await sql<{ id: string; name: string }>(
    "select id, name from tournaments order by created_at desc"
  );

  const matches = await sql<any>(
    `select m.id, m.status, m.score_a, m.score_b,
            m.team_a_id, m.team_b_id, ta.name as team_a, tb.name as team_b
       from matches m
       join teams ta on ta.id = m.team_a_id
       join teams tb on tb.id = m.team_b_id
      where ($1::text = '' or m.tournament_id::text = $1)
      order by m.started_at desc`,
    [tournamentId]
  );

  const matchIds = matches.map((m) => m.id);
  const events = matchIds.length
    ? await sql<any>(
        `select e.match_id, e.side, e.type, e.player_id, p.name as player_name, p.team_id
           from match_events e
           left join players p on p.id = e.player_id
          where e.match_id = any($1::uuid[])`,
        [matchIds]
      )
    : [];

  const players = await sql<any>(
    `select p.id, p.name, p.team_id, t.name as team_name
       from players p join teams t on t.id = p.team_id
      where ($1::text = '' or t.tournament_id::text = $1)`,
    [tournamentId]
  );

  const finished = matches.filter((m) => m.status === "finished");
  const teamMap = new Map<string, any>();
  const touch = (id: string, name: string) => {
    if (!teamMap.has(id)) {
      teamMap.set(id, { id, name, played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, points: 0 });
    }
    return teamMap.get(id);
  };
  for (const m of finished) {
    const a = touch(m.team_a_id, m.team_a);
    const b = touch(m.team_b_id, m.team_b);
    const sa = Number(m.score_a) || 0;
    const sb = Number(m.score_b) || 0;
    a.played++; b.played++;
    a.gf += sa; a.ga += sb; b.gf += sb; b.ga += sa;
    if (sa > sb) { a.wins++; b.losses++; a.points += 3; }
    else if (sb > sa) { b.wins++; a.losses++; b.points += 3; }
    else { a.draws++; b.draws++; a.points++; b.points++; }
  }

  const gamesByPlayer = new Map<string, Set<string>>();
  const statMap = new Map<string, any>();
  const savesByMatch = new Map<string, number>();
  for (const ev of events) {
    if (!ev.player_id) continue;
    if (!gamesByPlayer.has(ev.player_id)) gamesByPlayer.set(ev.player_id, new Set());
    gamesByPlayer.get(ev.player_id)!.add(ev.match_id);
    const st = statMap.get(ev.player_id) || {
      goals: 0, assists: 0, defense: 0, saves: 0, penalty_saves: 0,
      penalty_miss: 0, own_goal: 0, conceded: 0, penalty_goal: 0,
    };
    const TYPE_TO_STAT: Record<string, string> = {
      goal: "goals",
      assist: "assists",
      defense: "defense",
      save: "saves",
      penalty_save: "penalty_saves",
      penalty_miss: "penalty_miss",
      own_goal: "own_goal",
      conceded: "conceded",
      penalty_goal: "penalty_goal",
    };
    const statKey = TYPE_TO_STAT[ev.type];
    if (statKey) st[statKey] += 1;
    // جون من ضربة جزاء هو جون واحد: بيتحسب في عمود الجزاء وفي الأهداف كمان، مرة واحدة.
    if (ev.type === "penalty_goal") st.goals += 1;
    if (ev.type === "save") {
      const k = `${ev.player_id}|${ev.match_id}`;
      savesByMatch.set(k, (savesByMatch.get(k) || 0) + 1);
    }
    statMap.set(ev.player_id, st);
  }

  // شباك نظيفة: حارس ماسك ماتش خلص وفريقه مخدش فيه ولا جون.
  const cleanSheetMap = new Map<string, number>();
  for (const m of finished) {
    const sa = Number(m.score_a) || 0;
    const sb = Number(m.score_b) || 0;
    for (const p of players) {
      const saves = savesByMatch.get(`${p.id}|${m.id}`) || 0;
      if (saves <= 0) continue;
      const isA = p.team_id === m.team_a_id;
      const isB = p.team_id === m.team_b_id;
      if (!isA && !isB) continue;
      const conceded = isA ? sb : sa;
      if (conceded === 0) cleanSheetMap.set(p.id, (cleanSheetMap.get(p.id) || 0) + 1);
    }
  }

  const ratingOf = (st: any, games: number) => {
    const score =
      st.goals * 4 + st.assists * 3 + st.defense * 1.5 + st.saves * 1.5 + st.penalty_saves * 3 -
      st.penalty_miss * 2 - st.own_goal * 3 - st.conceded * 1;
    const raw = 6 + score / Math.max(1, games * 3);
    return Math.max(5, Math.min(10, Math.round(raw * 10) / 10));
  };

  const playerRows = players.map((p: any) => {
    const st = statMap.get(p.id) || {
      goals: 0, assists: 0, defense: 0, saves: 0, penalty_saves: 0,
      penalty_miss: 0, own_goal: 0, conceded: 0, penalty_goal: 0,
    };
    const games = gamesByPlayer.get(p.id)?.size ?? 0;
    return {
      id: p.id, name: p.name, teamId: p.team_id, teamName: p.team_name,
      games, ...st, clean_sheet: cleanSheetMap.get(p.id) || 0, rating: ratingOf(st, games),
    };
  });

  const best = (key: string) =>
    [...playerRows].sort((a, b) => (b as any)[key] - (a as any)[key] || b.rating - a.rating)[0] ?? null;

  const keeper = [...playerRows]
    .filter((p) => p.saves + p.penalty_saves + p.conceded > 0)
    .sort((a, b) => b.saves + b.penalty_saves - (a.saves + a.penalty_saves))[0] ?? null;

  return res.status(200).json({
    tournaments,
    matchCount: matches.length,
    playerCount: playerRows.length,
    teams: [...teamMap.values()].sort((a, b) => b.points - a.points || b.gf - b.ga - (a.gf - a.ga)),
    players: playerRows.sort((a, b) => b.rating - a.rating || b.goals - a.goals),
    top: {
      scorer: best("goals"),
      assister: best("assists"),
      contributor: [...playerRows].sort((a, b) => b.goals + b.assists - (a.goals + a.assists))[0] ?? null,
      keeper,
      best: [...playerRows].sort((a, b) => b.rating - a.rating)[0] ?? null,
    },
  });
}

async function handleSetup(req: any, res: any) {
  // كل أمر لوحده: Neon HTTP مايقبلش أكتر من أمر في استعلام واحد.
  const statements = SCHEMA.split(";")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const statement of statements) {
    await sql(statement);
  }
  const count = await sqlOne<{ n: number }>("select count(*)::int as n from app_users");
  if (count && count.n > 0) return res.status(409).json({ ok: true, already_initialized: true, users: count.n });
  const admin = await sqlOne(
    "insert into app_users (email, username, full_name, role, password_hash, must_change_password) values ($1,$2,$3,'admin',$4,false) on conflict (email) do nothing returning id",
    [ADMIN_EMAIL, ADMIN_USERNAME, ADMIN_NAME, ADMIN_PASSWORD_HASH]
  );
  const after = await sqlOne<{ n: number }>("select count(*)::int as n from app_users");
  return res.status(200).json({ ok: true, admin_created: !!admin, users: after?.n ?? null });
}

export default async function handler(req: any, res: any) {
  noStore(res);
  const url = String(req.url || "");
  const path = url.split("?")[0].replace(/^\/api\/?/, "").replace(/\/+$/, "").toLowerCase();

  try {
    if (path === "setup") return await handleSetup(req, res);
    if ((path === "login" || path === "auth/login") && req.method === "POST") return await handleLogin(req, res);
    if ((path === "logout" || path === "auth/logout") && req.method === "POST") return await handleLogout(req, res);
    if (path === "session" || path === "me" || path === "auth/me") return await handleMe(req, res);
    if (path === "users" || path === "admin/users") return await handleAdminUsers(req, res);
    if (path === "tournaments") return await handleTournaments(req, res);
    if (path === "matches") return await handleMatches(req, res);
    if (path === "match-events") return await handleMatchEvents(req, res);
    if (path === "teams") return await handleTeams(req, res);
    if (path === "leaderboard") return await handleLeaderboard(req, res);
    return res.status(404).json({ error: "not_found", path });
  } catch (e: any) {
    const msg = String(e?.message || e);
    if (msg.includes("duplicate key")) return res.status(409).json({ error: "duplicate" });
    console.error("[api]", path, msg);
    return res.status(500).json({ error: "server_error", path, detail: msg.slice(0, 300) });
  }
}
