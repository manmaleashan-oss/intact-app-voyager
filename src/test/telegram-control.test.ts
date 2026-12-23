import { describe, it, expect } from "vitest";
import { quizTimeLeft, serverCommand } from "@/lib/telegram-control";
describe("Telegram timer rules", () => {
  it("freezes remaining quiz time at the server pause time", () => {
    expect(quizTimeLeft("2026-12-24T09:10:00Z", "2026-12-24T09:05:00Z", Date.parse("2026-12-24T09:20:00Z"))).toBe(300);
  });
  it("continues counting when unpaused", () => {
    expect(quizTimeLeft("2026-12-24T09:10:00Z", null, Date.parse("2026-12-24T09:09:00Z"))).toBe(60);
  });
  it("does not revive an expired attempt", () => {
    expect(quizTimeLeft("2026-12-24T09:00:00Z", "2026-12-24T09:05:00Z")).toBe(0);
  });
  it("accepts only the existing cohort levels and bounded time additions", () => {
    expect(serverCommand.safeParse({ action: "cohort", target: "all", value: 60 }).success).toBe(true);
    expect(serverCommand.safeParse({ action: "cohort", target: "all", value: 200 }).success).toBe(false);
    expect(serverCommand.safeParse({ action: "extend", target: "director", value: 0 }).success).toBe(false);
  });
});
