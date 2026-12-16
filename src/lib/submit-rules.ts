/** How long Submit waits for the server before the answers are parked on the device instead. */
export const SUBMIT_TIMEOUT_MS = 12_000;
/** Jitter only spreads the routine background retry; a fresh connection or a new sealed paper sends at once. */
export const SEAL_RETRY_JITTER_MS = 3_700;

/**
 * What the student sees after tapping Submit: the official end screen only when the server
 * confirmed the paper, otherwise the paper is sealed on the device and retried.
 */
export function submitOutcome(serverStatus: string | null | undefined): "submitted" | "blocked" | "offline" {
  return serverStatus === "submitted" || serverStatus === "blocked" ? serverStatus : "offline";
}
/** Delay before a sealed paper is sent: none when the connection just returned or the paper was just sealed. */
export function sealFlushDelay(trigger: "start" | "online" | "sealed" | "retry", random: number): number {
  return trigger === "retry" ? 300 + random * SEAL_RETRY_JITTER_MS : 0;
}
