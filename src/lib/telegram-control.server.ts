import { z } from "zod";
import { serverCommand, type ServerCommand } from "@/lib/telegram-control";
import { escapeHtml } from "@/lib/telegram-bot";
const statusSchema = z.object({ at: z.string(), trafficPaused: z.boolean(), cohort: z.number().nullable(), online: z.number(), metrics: z.object({ connections: z.number().optional(), active: z.number().optional(), max_connections: z.number().optional() }), director: z.object({ live: z.boolean(), round: z.number(), writing: z.number(), submitted: z.number(), paused: z.number() }), quizzes: z.array(z.object({ id: z.string().uuid(), title: z.string(), paused: z.boolean(), writing: z.number(), submitted: z.number(), recentSync: z.string().nullable() })) });
async function admin() { const { supabaseAdmin } = await import("@/integrations/supabase/client.server"); return supabaseAdmin; }
/** Only invoked by the owner/session-verified Telegram handler. Never exported as a public server function. */
export async function serverSnapshot() {
  const sb = await admin(); const { data, error } = await sb.rpc("bot_server_status");
  if (error) throw new Error("Could not load server status.");
  const s = statusSchema.parse(data);
  const text = `🛰 <b>Server status</b> · ${escapeHtml(s.at)}\nTraffic sync: ${s.trafficPaused ? "PAUSED — timers keep running" : "OPEN"}\nCohort: ${s.cohort ?? "All"}\nDevices heard within 90 seconds: ${s.online}\nDatabase connections: ${s.metrics.connections ?? "Unavailable"} · active: ${s.metrics.active ?? "Unavailable"}\n\nDirector · Round ${s.director.round} · ${s.director.live ? "LIVE" : "CLOSED"}\nWriting: ${s.director.writing} · submitted: ${s.director.submitted} · paused: ${s.director.paused}\n\n${s.quizzes.map(q => `${escapeHtml(q.title)} · ${q.paused ? "PAUSED" : "LIVE"}\nWriting: ${q.writing} · submitted: ${q.submitted}\nLatest device sync: ${escapeHtml(q.recentSync ?? "None")}`).join("\n\n") || "No live class tests."}\n\nThis is a snapshot, not a guarantee of network speed. Offline devices cannot report pending local answers. Traffic gate may make online counts look lower.`;
  return { text, quizzes: s.quizzes };
}
export async function prepareServerControl(input: ServerCommand) {
  const c = serverCommand.parse(input); const snapshot = await serverSnapshot();
  if (c.action === "traffic") return `${c.target === "pause" ? "Pause" : "Reopen"} answer syncing for all devices? Students stay in their exams; timers keep running and local answers remain saved. Devices receive the change on their next check (reopening can take about a minute).`;
  if (c.action === "cohort") return `Set cohort size to ${c.value ?? "All"}? 60, 80 and All use slower, staggered device checks. This is traffic pacing, not a limit on how many students may sign in. Existing devices adopt it when they reload or next open a paper.`;
  const name = c.target === "director" ? "the current Director exam" : snapshot.quizzes.find(q => q.id === c.target)?.title;
  if (!name) throw new Error("This test is no longer live. Choose it again.");
  return `${c.action === "extend" ? `Add ${c.value} minutes to` : c.action === "pause" ? "Pause timers for" : "Resume timers for"} ${escapeHtml(name)}? Marks and answers stay unchanged. Only active attempts are affected. Offline devices cannot receive a pause until connected; do not rely on a remote pause during a network outage.`;
}
export async function applyServerControl(input: ServerCommand) {
  const c = serverCommand.parse(input); const sb = await admin();
  const { data, error } = await sb.rpc("bot_server_control", { p_action: c.action, p_target: c.target, ...( "value" in c && c.value !== null ? { p_value: c.value } : {}) });
  if (error) throw new Error("Could not change server control.");
  return `✅ ${c.action === "traffic" ? `Traffic sync ${c.target === "pause" ? "paused" : "reopened"}. Timers are unchanged.` : c.action === "cohort" ? `Cohort set to ${c.value ?? "All"}.` : `Timer action saved: ${c.action}. Affected: ${data ?? 0}.`}\nUse Server status to check the latest state.`;
}
