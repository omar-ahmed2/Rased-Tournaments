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


const attempts = new Map<string, { count: number; resetAt: number }>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  const rec = attempts.get(key);
  if (!rec || rec.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return false;
  }
  rec.count += 1;
  return rec.count > 12;
}

export default async function handler(req: any, res: any) {
  noStore(res);
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });

  const body = readBody(req);
  const identifier = String(body.identifier || "").trim();
  const password = String(body.password || "");
  if (!identifier || !password) return res.status(400).json({ error: "missing_fields" });

  const ip = String(req.headers?.["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (rateLimited(`${ip}:${identifier.toLowerCase()}`)) {
    return res.status(429).json({ error: "too_many_attempts" });
  }

  try {
    const row = await sqlOne(
      `select id, email, username, full_name, role, password_hash, must_change_password, disabled
         from app_users where lower(email) = lower($1) or lower(username) = lower($1) limit 1`,
      [identifier]
    );
    const ok = row ? await verifyPassword(password, row.password_hash) : false;
    if (!row || !ok || row.disabled) return res.status(401).json({ error: "invalid_credentials" });

    const token = await createSession(row.id);
    setSessionCookie(res, token);
    return res.status(200).json({
      user: {
        id: row.id,
        email: row.email,
        username: row.username,
        fullName: row.full_name,
        role: row.role,
        mustChangePassword: !!row.must_change_password,
      },
    });
  } catch (e: any) {
    console.error("[login]", e?.message || e);
    return res.status(500).json({ error: "server_error" });
  }
}
