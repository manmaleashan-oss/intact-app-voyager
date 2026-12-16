import { z } from "zod";
import { normalizeName } from "@/lib/identity";
import { kioskCommandSchema, kioskOnline, kioskPatch, ownKioskControl, type KioskCommand } from "@/lib/kiosk-rules";
import { decryptExitPin, encryptExitPin, exitPinHash, kioskHash, readKioskToken, signKiosk } from "@/lib/kiosk-crypto.server";
const db = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;
export const kioskWho = z.object({ name: z.string().min(1).max(100), id: z.string().min(3).max(30), token: z.string().uuid() });
export const kioskDevice = z.object({ challenge: z.string().regex(/^[a-f0-9]{64}$/), os: z.enum(["win32", "linux", "darwin"]), version: z.string().max(20), locked: z.boolean() });
async function verifyStudent(who: z.infer<typeof kioskWho>) {
  const sb = await db();
  const { data, error } = await sb.from("registered_students").select("student_code,full_name,session_token,face_verified").eq("student_code", who.id.toUpperCase()).maybeSingle();
  if (error || !data || !data.face_verified || data.session_token !== who.token || normalizeName(data.full_name) !== normalizeName(who.name)) throw new Error("Please sign in again.");
  return data.student_code;
}
export async function kioskPoll(who: z.infer<typeof kioskWho>, device: z.infer<typeof kioskDevice>) {
  const code = await verifyStudent(who); const sb = await db(); const session = await kioskHash(`${who.token}:${device.challenge}`);
  const { data, error } = await sb.from("kiosk_devices").upsert({ student_code: code, session_hash: session, ...device, last_seen_at: new Date().toISOString() }, { onConflict: "student_code" }).select("*").single();
  if (error || !data) throw new Error("Controller unavailable.");
  const c = ownKioskControl(data);
  return { frozen: c.frozen, message: c.message, frozenUntil: Date.parse(data.frozen_until ?? "") || 0, noticeUntil: Date.parse(data.notice_until ?? "") || 0, exitGrant: c.exit ? await signKiosk("exit", { challenge: device.challenge }, 30_000) : null };
}
export async function kioskPinExit(who: z.infer<typeof kioskWho>, challenge: string, pin: string) {
  const code = await verifyStudent(who); const sb = await db();
  const { data, error } = await sb.rpc("kiosk_try_exit", { p_code: code, p_session: await kioskHash(`${who.token}:${challenge}`), p_hash: await exitPinHash(pin) });
  if (error || !data) throw new Error("PIN not accepted. After 5 failed tries, wait 15 minutes. Ask IT Admin if needed.");
  return { grant: await signKiosk("exit", { challenge }, 30_000) };
}
export async function kioskList() {
  const sb = await db();
  const { data, error } = await sb.from("kiosk_devices").select("student_code,os,version,locked,last_seen_at,session_hash,control_session,frozen_until,notice,notice_until,exit_until").order("last_seen_at", { ascending: false }).limit(200);
  if (error) throw new Error("Could not load PC status.");
  const { data: cfg, error: cfgError } = await sb.from("kiosk_config").select("pin_cipher").eq("id", 1).single();
  if (cfgError) throw new Error("Could not load exit PIN.");
  let pin: string | null = null; if (cfg.pin_cipher) { try { pin = await decryptExitPin(cfg.pin_cipher); } catch { /* rotate after main admin secret changes */ } }
  return { pin, devices: (data ?? []).map(d => ({ code: d.student_code, os: d.os, version: d.version, locked: d.locked, seen: d.last_seen_at, online: kioskOnline(d.last_seen_at), frozen: ownKioskControl(d).frozen })) };
}
const approvalSchema = z.object({ nonce: z.string().uuid(), command: kioskCommandSchema, devices: z.array(z.object({ code: z.string(), session: z.string(), challenge: z.string() })).max(200) });
export async function prepareKiosk(command: KioskCommand) {
  const sb = await db();
  let q = sb.from("kiosk_devices").select("student_code,session_hash,challenge,last_seen_at").gt("last_seen_at", new Date(Date.now() - 90_000).toISOString()).order("student_code").limit(201);
  if (command.target !== "all") q = q.eq("student_code", command.target);
  const { data, error } = command.action === "rotate-pin" ? { data: [], error: null } : await q;
  if (error || (command.action !== "rotate-pin" && !data?.length)) throw new Error("No connected PC matches. Open the updated desktop app and sign in first.");
  if ((data?.length ?? 0) > 200) throw new Error("Choose an individual student; this command is limited to 200 PCs.");
  const payload = { nonce: crypto.randomUUID(), command, devices: (data ?? []).map(d => ({ code: d.student_code, session: d.session_hash, challenge: d.challenge })) };
  return { approval: await signKiosk("approve", payload, 120_000), count: payload.devices.length };
}
export async function applyKiosk(approval: string) {
  const p = approvalSchema.parse(await readKioskToken(approval, "approve", 120_000)); const sb = await db();
  const { error: replay } = await sb.from("kiosk_actions").insert({ id: p.nonce, action: p.command.action, target: p.command.target });
  if (replay) throw new Error("Approval was already used. Refresh and try again.");
  if (p.command.action === "rotate-pin") {
    const pin = String(100000 + crypto.getRandomValues(new Uint32Array(1))[0]! % 900000);
    const { error } = await sb.from("kiosk_config").update({ pin_hash: await exitPinHash(pin), pin_cipher: await encryptExitPin(pin), updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) throw new Error("Could not rotate PIN.");
    return { changed: 0, pin };
  }
  let changed = 0;
  // Sequential bounded writes; every target is bound to the exact session and native challenge previewed.
  for (const d of p.devices) {
    const { data, error } = await sb.from("kiosk_devices").update(kioskPatch(p.command, d.session)).eq("student_code", d.code).eq("session_hash", d.session).eq("challenge", d.challenge).select("student_code");
    if (error) throw new Error("Some PCs may have received the command. Refresh status before retrying.");
    changed += data?.length ?? 0;
  }
  return { changed, pin: null };
}
