import { z } from "zod";
export const KIOSK_VERSION = "1.4";
export const KIOSK_ONLINE_MS = 90_000;
export const kioskCommandSchema = z.object({
  action: z.enum(["freeze", "resume", "notice", "exit", "rotate-pin"]),
  target: z.string().regex(/^(all|BH-12[ABC]-\d{2,3})$/),
  message: z.string().trim().max(300).default(""),
}).superRefine((v, ctx) => {
  if (v.action === "notice" && !v.message) ctx.addIssue({ code: "custom", message: "Enter a notice." });
  if (v.action === "rotate-pin" && v.target !== "all") ctx.addIssue({ code: "custom", message: "Exit PIN applies to all PCs." });
});
export type KioskCommand = z.infer<typeof kioskCommandSchema>;
export function kioskOnline(at: string, now = Date.now()) { return now - Date.parse(at) < KIOSK_ONLINE_MS; }
export function ownKioskControl(d: { session_hash: string; control_session: string | null; frozen_until: string | null; notice: string; notice_until: string | null; exit_until: string | null }, now = Date.now()) {
  const own = d.session_hash === d.control_session;
  return { frozen: own && Date.parse(d.frozen_until ?? "") > now, message: own && Date.parse(d.notice_until ?? "") > now ? d.notice : "", exit: own && Date.parse(d.exit_until ?? "") > now };
}
export function kioskPatch(command: KioskCommand, session: string, now = Date.now()): { control_session: string; frozen_until?: string | null; notice?: string; notice_until?: string | null; exit_until?: string | null } {
  const iso = (ms: number) => new Date(now + ms).toISOString();
  const base = { control_session: session };
  switch (command.action) {
    case "freeze": return { ...base, frozen_until: iso(10 * 60_000), notice: command.message || "Screen held by IT Admin. Please wait. Your exam timer keeps running.", notice_until: iso(10 * 60_000), exit_until: null };
    case "resume": return { ...base, frozen_until: null, notice: "", notice_until: null, exit_until: null };
    case "notice": return { ...base, notice: command.message, notice_until: iso(5 * 60_000) };
    case "exit": return { ...base, exit_until: iso(60_000) };
    default: throw new Error("Not a device command.");
  }
}
