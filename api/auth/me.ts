import { currentUser, setNoStore } from "../_lib/auth";

export default async function handler(req: any, res: any) {
  setNoStore(res);
  if (req.method !== "GET") return res.status(405).json({ error: "method_not_allowed" });
  try {
    const user = await currentUser(req);
    return res.status(200).json({ user });
  } catch (e: any) {
    console.error("[me]", e?.message || e);
    return res.status(500).json({ error: "server_error" });
  }
}
