// The only code that talks to Google. Needs GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and TOKEN_KEY.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const SCOPES = "https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";

export type Mail = { id: string; from: string; to: string; subject: string; date: string; snippet: string };

function env(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Email is not set up: ${name} is missing`);
  return value;
}

// Practice mode keeps everything in memory, so a key made up for this run is enough there.
const memory = globalThis as unknown as { tokenKey?: string };
const secretKey = () => process.env.TOKEN_KEY || (process.env.NEXT_PUBLIC_SUPABASE_URL ? env("TOKEN_KEY") : (memory.tokenKey ??= randomBytes(32).toString("hex")));
const key = () => createHash("sha256").update(secretKey()).digest();

export function seal(secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

export function open(sealed: string) {
  const raw = Buffer.from(sealed, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

export function consentUrl(redirect: string, state: string, scope = SCOPES) {
  const query = new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), redirect_uri: redirect, response_type: "code", scope, access_type: "offline", prompt: "consent", state });
  return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
}

export async function google<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`Google refused the request (${response.status})`);
  return response.json() as Promise<T>;
}

export function token(params: Record<string, string>) {
  const body = new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"), ...params });
  return google<{ access_token: string; refresh_token?: string }>("https://oauth2.googleapis.com/token", { method: "POST", body });
}

/** Finishes "Connect Gmail": returns the address and the sign-in to keep. */
export async function connect(code: string, redirect: string) {
  const { access_token, refresh_token } = await token({ code, redirect_uri: redirect, grant_type: "authorization_code" });
  if (!refresh_token) throw new Error("Google did not give a lasting sign-in. Try connecting again.");
  const profile = await google<{ emailAddress: string }>(`${API}/profile`, { headers: { authorization: `Bearer ${access_token}` } });
  return { email: profile.emailAddress, secret: seal(refresh_token) };
}

export function buildMessage(to: string, subject: string, body: string) {
  // Line breaks in a header would let extra headers be slipped in.
  if (/[\r\n,;<>]/.test(to)) throw new Error("That is not a single email address");
  const encoded = Buffer.from(subject.replace(/[\r\n]+/g, " "), "utf8").toString("base64");
  const headers = [`To: ${to}`, `Subject: =?UTF-8?B?${encoded}?=`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64"];
  return Buffer.from(`${headers.join("\r\n")}\r\n\r\n${Buffer.from(body, "utf8").toString("base64")}`).toString("base64url");
}

export async function authorised(secret: string) {
  const { access_token } = await token({ refresh_token: open(secret), grant_type: "refresh_token" });
  return { authorization: `Bearer ${access_token}` };
}

async function read(id: string, headers: Record<string, string>): Promise<Mail> {
  const fields = ["Message-ID", "From", "To", "Subject", "Date"].map((h) => `metadataHeaders=${h}`).join("&");
  const message = await google<{ snippet: string; payload: { headers: { name: string; value: string }[] } }>(`${API}/messages/${id}?format=metadata&${fields}`, { headers });
  const header = (name: string) => message.payload.headers.find((h) => h.name.toLowerCase() === name)?.value ?? "";
  return { id: header("message-id") || id, from: header("from"), to: header("to"), subject: header("subject"), date: header("date"), snippet: message.snippet };
}

export async function send(secret: string, to: string, subject: string, body: string) {
  const headers = await authorised(secret);
  const sent = await google<{ id: string }>(`${API}/messages/send`, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ raw: buildMessage(to, subject, body) }) });
  return read(sent.id, headers);
}

/** Recent mail to or from these addresses only. Nothing else in the mailbox is read. */
export async function search(secret: string, addresses: string[]) {
  const headers = await authorised(secret);
  const found: Mail[] = [];
  for (let i = 0; i < addresses.length; i += 20) {
    const q = addresses.slice(i, i + 20).map((a) => `from:${a} OR to:${a}`).join(" OR ");
    const list = await google<{ messages?: { id: string }[] }>(`${API}/messages?${new URLSearchParams({ q: `newer_than:90d (${q})`, maxResults: "50" })}`, { headers });
    for (const { id } of list.messages ?? []) found.push(await read(id, headers));
  }
  return found;
}
