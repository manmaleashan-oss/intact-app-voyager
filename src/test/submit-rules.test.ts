import { describe, expect, it } from "vitest";
import { sealFlushDelay, submitOutcome } from "@/lib/submit-rules";

describe("online submission", () => {
  it("shows the official end screen only when the server confirms the paper", () => {
    expect(submitOutcome("submitted")).toBe("submitted");
    expect(submitOutcome("blocked")).toBe("blocked");
  });
  it("parks the paper on the device only when the request fails or is unconfirmed", () => {
    expect(submitOutcome(null)).toBe("offline");
    expect(submitOutcome(undefined)).toBe("offline");
    expect(submitOutcome("in_progress")).toBe("offline");
  });
  it("sends a sealed paper at once when a connection is present, with no random delay", () => {
    expect(sealFlushDelay("online", 0.99)).toBe(0);
    expect(sealFlushDelay("sealed", 0.99)).toBe(0);
    expect(sealFlushDelay("start", 0.99)).toBe(0);
    expect(sealFlushDelay("retry", 0)).toBe(300);
  });
});
