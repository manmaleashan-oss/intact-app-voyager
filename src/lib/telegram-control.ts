import { z } from "zod";
export const timerTarget = z.union([z.literal("director"), z.string().uuid()]);
export const serverCommand = z.discriminatedUnion("action", [
  z.object({ action: z.literal("traffic"), target: z.enum(["pause", "resume"]) }),
  z.object({ action: z.literal("cohort"), target: z.literal("all"), value: z.union([z.literal(20), z.literal(40), z.literal(60), z.literal(80), z.null()]) }),
  z.object({ action: z.enum(["pause", "resume"]), target: timerTarget }),
  z.object({ action: z.literal("extend"), target: timerTarget, value: z.union([z.literal(5), z.literal(10)]) }),
]);
export type ServerCommand = z.infer<typeof serverCommand>;
export const quizTimeLeft = (deadline: string, pausedAt: string | null, time = Date.now()) => Math.max(0, Math.ceil((Date.parse(deadline) - (pausedAt ? Date.parse(pausedAt) : time)) / 1000));
