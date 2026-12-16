import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { studentDeliverSeal } from "@/lib/offline-exam.functions";
import { acknowledgeSeal, SEAL_CHANGED, sealedExams, type SealedExam } from "@/lib/offline-exam";
import { sealFlushDelay } from "@/lib/submit-rules";

export function useOfflineSubmissions(studentId: string | undefined) {
  const deliver = useServerFn(studentDeliverSeal);
  const [pending, setPending] = useState<SealedExam[]>([]);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const retry = useRef<() => void>(() => {});
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => { if (live) setPending(sealedExams().filter((x) => x.studentId === studentId)); };
    const flush = async () => {
      refresh();
      // The request itself is the connection test: some desktop shells wrongly report being offline.
      if (busy.current || !studentId || !sealedExams().some((x) => x.studentId === studentId)) return;
      busy.current = true;
      try {
        for (const record of sealedExams().filter((x) => x.studentId === studentId)) {
          const result = await deliver({ data: { id: record.studentId, name: record.name, token: record.token, receipt: record.receipt, answers: record.answers, sealedAt: record.sealedAt, reason: record.reason, violations: record.violations } });
          if (result.status !== "submitted" && result.status !== "blocked") throw new Error("Completion not acknowledged.");
          localStorage.removeItem(`bh-exam-backup-${record.attemptId}`);
          acknowledgeSeal(record.receipt);
          window.dispatchEvent(new CustomEvent("bh-seal-delivered", { detail: { attemptId: record.attemptId, status: result.status } }));
          if (live) setError("");
        }
      } catch (e) {
        if (live) setError(e instanceof Error && /sign in|staff review/i.test(e.message) ? e.message : "Waiting for connection. Your sealed answers are saved on this device.");
      } finally { busy.current = false; refresh(); }
    };
    const wake = (trigger: "start" | "online" | "sealed" | "retry") => {
      refresh();
      if (timer) clearTimeout(timer);
      const delay = sealFlushDelay(trigger, Math.random());
      if (delay === 0) { timer = null; void flush(); } else timer = setTimeout(() => { void flush(); }, delay);
    };
    const onOnline = () => wake("online"); const onSealed = () => wake("sealed");
    retry.current = () => { void flush(); };
    refresh(); wake("start");
    const interval = setInterval(() => wake("retry"), 30000);
    window.addEventListener("online", onOnline); window.addEventListener(SEAL_CHANGED, onSealed);
    return () => { live = false; clearInterval(interval); if (timer) clearTimeout(timer); window.removeEventListener("online", onOnline); window.removeEventListener(SEAL_CHANGED, onSealed); };
  }, [studentId]);
  return { pending, error, retry: () => retry.current() };
}