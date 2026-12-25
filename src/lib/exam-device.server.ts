import { getRequestHeader } from "@tanstack/react-start/server";
import { createServerOnlyFn } from "@tanstack/react-start";
import { clientInfo } from "@/lib/room-rules";

/** Classify the actual request, never a client-supplied kind. UA is not tamper-proof attestation. */
export const requestExamClient = createServerOnlyFn(() => {
  return clientInfo(getRequestHeader("user-agent") ?? "");
});