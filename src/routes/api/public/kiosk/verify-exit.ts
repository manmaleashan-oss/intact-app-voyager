import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
export const Route = createFileRoute("/api/public/kiosk/verify-exit")({ server: { handlers: { POST: async ({ request }) => {
  const headers = { "Cache-Control": "no-store" };
  try {
    if (Number(request.headers.get("content-length") ?? 0) > 2000) return new Response("Too large", { status: 413, headers });
    const v = z.object({ grant: z.string().max(1500), challenge: z.string().regex(/^[a-f0-9]{64}$/) }).parse(await request.json());
    const { readKioskToken } = await import("@/lib/kiosk-crypto.server");
    const p = z.object({ challenge: z.string() }).parse(await readKioskToken(v.grant, "exit", 30_000));
    if (p.challenge !== v.challenge) return new Response("Unauthorized", { status: 401, headers });
    return Response.json({ ok: true }, { headers });
  } catch { return new Response("Unauthorized", { status: 401, headers }); }
} } } });
