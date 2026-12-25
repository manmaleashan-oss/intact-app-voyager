/** Rush flag: a submission averaging under RUSH_SECONDS_PER_ANSWER per answered question (with at least RUSH_MIN_ANSWERS answers) alerts the Director. */
export const RUSH_MIN_ANSWERS = 10;
export const RUSH_SECONDS_PER_ANSWER = 15;
export const WATERMARK_MOVE_MS = 15_000;

export function isRushSubmission(answered: number, elapsedSeconds: number): boolean {
  return answered >= RUSH_MIN_ANSWERS && elapsedSeconds >= 0 && elapsedSeconds < answered * RUSH_SECONDS_PER_ANSWER;
}

/** Where the moving watermark sits (percent of the card) for a student at a given tick; stays inside the card. */
export function watermarkSpot(seed: string, tick: number): { x: number; y: number } {
  let h = 2166136261;
  for (const c of `${seed}:${tick}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return { x: 4 + (h % 56), y: 6 + ((h >>> 8) % 76) };
}

/** Tecno blocks on the first detected departure; other devices retain their existing limits. */
export function deviceShouldBlock(kind: string | null, violations: number, allowedWarnings: number): boolean {
  return /Tecno/i.test(kind ?? "") ? violations >= 1 : violations > allowedWarnings;
}
/** Ignore keyboard events in the caller; detect smaller floating-window changes on Tecno. */
export function suspiciousExamResize(tecno: boolean, base: { w: number; h: number }, size: { w: number; h: number }): boolean {
  return size.w < base.w * (tecno ? 0.92 : 0.75) || size.h < base.h * (tecno ? 0.88 : 0.7);
}

export function sealedDeliveryReason(kind: string | null, violations: number, reason: "blocked" | "submitted" | "timeup") {
  return deviceShouldBlock(kind, violations, 100) ? "blocked" : reason;
}
