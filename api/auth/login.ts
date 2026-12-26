import {
  readBody, verifyPassword, createSession, setSessionCookie, sqlOne, setNoStore,
} from "../_lib/auth";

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
  setNoStore(res);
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
         from app_users
        where lower(email) = lower($1) or lower(username) = lower($1)
        limit 1`,
      [identifier]
    );

    const ok = row ? await verifyPassword(password, row.password_hash) : false;
    if (!row || !ok || row.disabled) {
      return res.status(401).json({ error: "invalid_credentials" });
    }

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
