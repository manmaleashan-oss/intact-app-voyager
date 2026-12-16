import { describe, it, expect, vi } from "vitest";
import { createRequire } from "node:module";
import { kioskCommandSchema, kioskPatch, ownKioskControl, kioskOnline } from "@/lib/kiosk-rules";
import { readKioskToken, signKiosk, encryptExitPin, decryptExitPin, exitPinHash } from "@/lib/kiosk-crypto.server";
const NOW = 1000000;
const require = createRequire(import.meta.url);
const { blockedInput, BLOCKED_GLOBAL, trustedUrl } = require("../../electron/kiosk-policy.cjs");
describe("Desktop controller rules", () => {
  it("holds only the current session", () => {
    const d = { session_hash: "new", control_session: "old", frozen_until: new Date(NOW+5000).toISOString(), notice: "Private", notice_until: new Date(NOW+5000).toISOString(), exit_until: new Date(NOW+5000).toISOString() };
    expect(ownKioskControl(d,NOW)).toEqual({ frozen:false,message:"",exit:false });
    expect(ownKioskControl({...d,control_session:"new"},NOW)).toEqual({ frozen:true,message:"Private",exit:true });
  });
  it("expires screen holds after 10 minutes without touching exam clocks", () => {
    const p = kioskPatch({action:"freeze",target:"all",message:""},"session",NOW);
    expect(p.frozen_until).toBe(new Date(NOW+600000).toISOString());
    expect(p).not.toHaveProperty("deadline_at");
    const d = { session_hash:"session", control_session:"session", notice:"hold", frozen_until:p.frozen_until!,notice_until:p.notice_until!,exit_until:null };
    expect(ownKioskControl(d,NOW+600000).frozen).toBe(false);
  });
  it("releases the screen and clears stale notices and exit commands", () => {
    expect(kioskPatch({action:"resume",target:"all",message:""},"s",NOW)).toEqual({control_session:"s",frozen_until:null,notice:"",notice_until:null,exit_until:null});
  });
  it("notices expire after 5 minutes and exits after 1 minute", () => {
    expect(kioskPatch({action:"notice",target:"all",message:"Hello"},"s",NOW).notice_until).toBe(new Date(NOW+300000).toISOString());
    expect(kioskPatch({action:"exit",target:"all",message:""},"s",NOW).exit_until).toBe(new Date(NOW+60000).toISOString());
  });
  it("requires valid targets and nonempty notices", () => {
    expect(kioskCommandSchema.safeParse({action:"exit",target:"anything",message:""}).success).toBe(false);
    expect(kioskCommandSchema.safeParse({action:"notice",target:"all",message:" "}).success).toBe(false);
  });
  it("marks PCs offline after 90 seconds", () => { expect(kioskOnline(new Date(NOW-90000).toISOString(),NOW)).toBe(false); expect(kioskOnline(new Date(NOW-89000).toISOString(),NOW)).toBe(true); });
  it("blocks Esc and F keys only while locked", () => {
    for (const key of ["Escape","F1","F11"]) { expect(blockedInput({key},true)).toBe(true); expect(blockedInput({key},false)).toBe(false); }
    expect(blockedInput({key:"a"},true)).toBe(false); expect(BLOCKED_GLOBAL).toContain("Escape");
  });
  it("rejects lookalike origins for native IPC", () => {
    expect(trustedUrl("https://school.example.evil/student","https://school.example")).toBe(false);
    expect(trustedUrl("https://school.example/student","https://school.example")).toBe(true);
  });
  it("requires authentic, unexpired, purpose-bound exit grants", async () => {
    const t = await signKiosk("exit",{challenge:"test"},30000,"secret",NOW);
    expect(await readKioskToken(t,"exit",30000,"secret",NOW)).toEqual({challenge:"test"});
    await expect(readKioskToken(t,"exit",30000,"wrong",NOW)).rejects.toThrow();
    await expect(readKioskToken(t,"approve",30000,"secret",NOW)).rejects.toThrow();
    await expect(readKioskToken(t,"exit",30000,"secret",NOW+30000)).rejects.toThrow();
    await expect(readKioskToken(t+".extra","exit",30000,"secret",NOW)).rejects.toThrow();
  });
  it("stores the exit PIN encrypted and separately hashed", async () => {
    vi.stubEnv("IT_ADMIN_PASSCODE","test-secret");
    try { const cipher = await encryptExitPin("123456"); expect(cipher).not.toContain("123456"); expect(await decryptExitPin(cipher)).toBe("123456"); expect(await exitPinHash("123456")).not.toBe("123456"); expect(await exitPinHash("123456")).not.toBe(await exitPinHash("123457")); } finally { vi.unstubAllEnvs(); }
  });
});
