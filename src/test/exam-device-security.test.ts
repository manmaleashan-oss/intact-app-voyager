import { describe, expect, it, vi } from "vitest";
import { clientInfo, examDeviceAllowed } from "@/lib/room-rules";
import { isWebExamBlocked, isOutdatedApp, isIosDevice } from "@/lib/telegram-webview";
import { deviceShouldBlock, suspiciousExamResize, sealedDeliveryReason } from "@/lib/exam-integrity";
import { requestExamClient } from "@/lib/exam-device.server";
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: vi.fn(() => "Mozilla Windows NT 10.0 Chrome/120") }));
const tecno = "Mozilla/5.0 (Linux; Android 14; TECNO CK8n) Chrome/120 BHSSSExamApp/1.3";
const desktop = "Mozilla/5.0 Windows NT 10.0 BHSSSExamApp/1.1.2 BHSSSDesktop";
const t = Date.parse("2026-12-25T10:00:00Z");
describe("exam device security", () => {
  it("requires active permission for every desktop browser", () => {
    expect(clientInfo("Mozilla/5.0 Macintosh Chrome/120", true).kind).toBe("Desktop Web");
    expect(examDeviceAllowed("Desktop Web", null, t)).toBe(false);
    expect(examDeviceAllowed("Desktop Web", "2026-12-25T09:00:00Z", t)).toBe(false);
    expect(examDeviceAllowed("Desktop Web", "2026-12-25T11:00:00Z", t)).toBe(true);
  });
  it("never grants an iPhone exam even with active permission", () => {
    expect(examDeviceAllowed("iPhone App", "2026-12-25T11:00:00Z", t)).toBe(false);
    expect(isWebExamBlocked({ userAgent: "iPhone BHSSSExamApp/1.3", isStandalone: true })).toBe(true);
  });
  it("detects iPad desktop mode without blocking Mac computers", () => {
    expect(isIosDevice("Macintosh", 5)).toBe(true);
    expect(isIosDevice("Macintosh", 0)).toBe(false);
  });
  it("allows the current desktop app without a code or Android update blocker", () => {
    expect(clientInfo(desktop).kind).toBe("Desktop App");
    expect(examDeviceAllowed(clientInfo(desktop).kind, null, t)).toBe(true);
    expect(isWebExamBlocked({ userAgent: desktop, isStandalone: false })).toBe(false);
    expect(isOutdatedApp(desktop)).toBe(false);
  });
  it("labels Tecno and blocks its first departure for Director and teacher tests", () => {
    expect(clientInfo(tecno).kind).toBe("Tecno Android App");
    for (const allowed of [2, 3]) {
      expect(deviceShouldBlock(clientInfo(tecno).kind, 0, allowed)).toBe(false);
      expect(deviceShouldBlock(clientInfo(tecno).kind, 1, allowed)).toBe(true);
      expect(deviceShouldBlock("Android App", allowed, allowed)).toBe(false);
      expect(deviceShouldBlock("Android App", allowed + 1, allowed)).toBe(true);
    }
  });
  it("detects smaller Tecno window reductions without treating an unchanged screen as cheating", () => {
    const base = { w: 400, h: 800 };
    expect(suspiciousExamResize(true, base, base)).toBe(false);
    expect(suspiciousExamResize(true, base, { w: 360, h: 800 })).toBe(true);
    expect(suspiciousExamResize(true, base, { w: 400, h: 690 })).toBe(true);
    expect(suspiciousExamResize(false, base, { w: 360, h: 800 })).toBe(false);
  });
  it("blocks delivery of a Tecno first-warning seal even if marked submitted", () => {
    expect(sealedDeliveryReason("Tecno Android App", 1, "submitted")).toBe("blocked");
    expect(sealedDeliveryReason("Tecno Mobile Web", 1, "timeup")).toBe("blocked");
    expect(sealedDeliveryReason("Tecno Android App", 0, "submitted")).toBe("submitted");
    expect(sealedDeliveryReason("Android App", 1, "submitted")).toBe("submitted");
  });
  it("classifies server requests as desktop web rather than trusting a reported app kind", () => {
    expect(requestExamClient().kind).toBe("Desktop Web");
    expect(examDeviceAllowed(requestExamClient().kind, null, t)).toBe(false);
  });
});
