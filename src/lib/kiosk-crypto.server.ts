const enc = new TextEncoder();
const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
export function kioskSecret() { const s = process.env["IT_ADMIN_PASSCODE"]; if (!s) throw new Error("IT Admin is not configured."); return s; }
export async function kioskHash(value: string) { return hex(await crypto.subtle.digest("SHA-256", enc.encode(value))); }
async function hmac(value: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(`bh-kiosk:${value}`)));
}
export async function signKiosk(kind: string, payload: unknown, ttl: number, secret = kioskSecret(), now = Date.now()) {
  const body = btoa(unescape(encodeURIComponent(JSON.stringify({ kind, payload, exp: now + ttl }))));
  return `${body}.${await hmac(body, secret)}`;
}
export async function readKioskToken(token: string, kind: string, ttl: number, secret = kioskSecret(), now = Date.now()): Promise<unknown> {
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra) throw new Error("Invalid approval.");
  const expected = await hmac(body, secret);
  let diff = sig.length ^ expected.length; for (let i = 0; i < expected.length; i++) diff |= (sig.charCodeAt(i) || 0) ^ expected.charCodeAt(i);
  if (diff) throw new Error("Invalid approval.");
  const v = JSON.parse(decodeURIComponent(escape(atob(body)))) as { kind: string; exp: number; payload: unknown };
  if (v.kind !== kind || !Number.isFinite(v.exp) || v.exp <= now || v.exp > now + ttl) throw new Error("Approval expired.");
  return v.payload;
}
async function aesKey() { return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", enc.encode(`kiosk-pin:${kioskSecret()}`)), "AES-GCM", false, ["encrypt", "decrypt"]); }
export async function encryptExitPin(pin: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(), enc.encode(pin)));
  return btoa(String.fromCharCode(...iv, ...encrypted));
}
export async function decryptExitPin(cipher: string) {
  const bytes = Uint8Array.from(atob(cipher), c => c.charCodeAt(0));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, await aesKey(), bytes.slice(12)));
}
export async function exitPinHash(pin: string) { return hmac(`exit-pin:${pin}`, kioskSecret()); }
