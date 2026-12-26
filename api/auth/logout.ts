import { parseCookies, destroySession, clearSessionCookie, SESSION_COOKIE, setNoStore } from "../_lib/auth";

export default async function handler(req: any, res: any) {
  setNoStore(res);
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });
  const token = parseCookies(req.headers?.cookie)[SESSION_COOKIE];
  try {
    await destroySession(token || "");
  } catch (e: any) {
    console.error("[logout]", e?.message || e);
  }
  clearSessionCookie(res);
  return res.status(200).json({ ok: true });
}
