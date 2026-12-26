// Neon Postgres عبر HTTP — من غير أي مكتبة إضافية.
// DATABASE_URL لازم يكون connection string كامل من Neon.

type SqlResult = { rows: Record<string, any>[]; rowCount: number };

function connectionString(): string {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || "";
  if (!url) throw new Error("DATABASE_URL is not set");
  return url;
}

function endpoint(url: string): string {
  const u = new URL(url);
  return `https://${u.host}/sql`;
}

export async function sql<T = any>(query: string, params: any[] = []): Promise<T[]> {
  const conn = connectionString();
  const res = await fetch(endpoint(conn), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Neon-Connection-String": conn,
      "Neon-Raw-Text-Output": "true",
      "Neon-Array-Mode": "false",
    },
    body: JSON.stringify({ query, params }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`db ${res.status}: ${text.slice(0, 400)}`);
  const data = JSON.parse(text) as SqlResult;
  return (data.rows || []) as T[];
}

export async function sqlOne<T = any>(query: string, params: any[] = []): Promise<T | null> {
  const rows = await sql<T>(query, params);
  return rows.length ? rows[0] : null;
}
