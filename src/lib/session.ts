import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "./db";

const COOKIE = "kasino_session";

async function signingSecret(): Promise<string> {
  const existing = await sql<{ value: string }>(
    "select value from app_kv where key = $1",
    ["session_hmac"],
  );
  if (existing[0]?.value) return existing[0].value;

  const value = randomBytes(32).toString("hex");
  const inserted = await sql<{ value: string }>(
    `insert into app_kv (key, value) values ('session_hmac', $1)
     on conflict (key) do update set value = app_kv.value
     returning value`,
    [value],
  );
  return inserted[0]?.value || value;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export type SessionPayload = {
  playerId: string;
  demo: boolean;
  exp: number;
};

export async function encodeSession(
  data: Omit<SessionPayload, "exp">,
  ttlSec = 60 * 60 * 24 * 30,
) {
  const payload: SessionPayload = { ...data, exp: Math.floor(Date.now() / 1000) + ttlSec };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const secret = await signingSecret();
  return `${body}.${sign(body, secret)}`;
}

export async function decodeSession(
  token: string | undefined | null,
): Promise<SessionPayload | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const secret = await signingSecret();
  const expected = sign(body, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.playerId || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function readSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  return decodeSession(jar.get(COOKIE)?.value);
}

export async function writeSession(data: Omit<SessionPayload, "exp">) {
  const jar = await cookies();
  const secure = process.env.NODE_ENV === "production";
  jar.set(COOKIE, await encodeSession(data), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}
