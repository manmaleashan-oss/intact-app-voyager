import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Power, LockKeyhole } from "lucide-react";
import { Btn } from "@/components/Shell";
import { studentKioskExit, studentKioskPoll } from "@/lib/kiosk.functions";
import type { PublicStudent } from "@/lib/students.functions";
type Device = { challenge: string; os: "win32" | "linux" | "darwin"; version: string; locked: boolean };
type Bridge = { controllerInfo?: () => Promise<Device>; exitWithGrant?: (grant: string) => Promise<boolean> };
const bridge = () => (window as unknown as { BHExamApp?: Bridge }).BHExamApp;
export function KioskClient({ student, onFrozen }: { student: PublicStudent; onFrozen?: (frozen: boolean) => void }) {
  const [device, setDevice] = useState<Device | null>(null);
  const [ask, setAsk] = useState(false); const [pin, setPin] = useState(""); const [error, setError] = useState(""); const [tick, setTick] = useState(0);
  const poll = useServerFn(studentKioskPoll); const exit = useServerFn(studentKioskExit);
  const who = { id: student.id, name: student.name, token: student.sessionToken ?? "" };
  useEffect(() => { let live = true; bridge()?.controllerInfo?.().then(d => { if (live) setDevice(d); }); return () => { live = false; }; }, []);
  const state = useQuery({ queryKey: ["kiosk-student", student.id, student.sessionToken, device?.challenge], enabled: !!device && !!student.sessionToken, queryFn: async () => {
    const d = await bridge()?.controllerInfo?.(); if (!d) throw new Error("Desktop controller unavailable."); return poll({ data: { ...who, device: d } });
  }, refetchInterval: 15_000, retry: false, refetchOnWindowFocus: false });
  const frozen = !!state.data?.frozen && state.data.frozenUntil > tick;
  const message = state.data && state.data.noticeUntil > tick ? state.data.message : "";
  useEffect(() => { const t = setInterval(() => setTick(Date.now()), 1000); setTick(Date.now()); return () => clearInterval(t); }, []);
  useEffect(() => { onFrozen?.(frozen); return () => onFrozen?.(false); }, [frozen, onFrozen]);
  useEffect(() => { if (state.data?.exitGrant) { bridge()?.exitWithGrant?.(state.data.exitGrant).then(ok => { if (!ok) setError("Exit could not be verified. Check the connection and retry."); }); } }, [state.data?.exitGrant]);
  const mutation = useMutation({ mutationFn: async () => {
    if (!device) throw new Error("Use the updated desktop app.");
    const result = await exit({ data: { ...who, challenge: device.challenge, pin } });
    if (!await bridge()?.exitWithGrant?.(result.grant)) throw new Error("Exit could not be verified. Check your connection.");
  }, onError: e => { setError(e instanceof Error ? e.message : "PIN not accepted."); setPin(""); } });
  if (!device) return null;
  return <>
    {!frozen && message && <div role="status" className="fixed left-3 right-3 top-20 z-[95] rounded-xl border border-warning bg-background p-3 text-center text-sm">IT Admin: {message}</div>}
    <Btn variant="ghost" className="fixed bottom-3 left-3 z-[100] border border-border bg-background text-xs" onClick={() => { setAsk(true); setError(""); }}><Power className="h-4 w-4" />Emergency exit</Btn>
    {frozen && <div role="dialog" aria-modal="true" aria-label="Screen held by IT Admin" className="fixed inset-0 z-[90] grid place-items-center bg-background p-6 text-center"><div className="max-w-sm"><LockKeyhole className="mx-auto h-10 w-10 text-warning" /><h2 className="mt-4 text-xl font-bold">Screen held by IT Admin</h2><p className="mt-3 text-sm">{message || "Please wait. Your exam timer keeps running."}</p><p className="mt-3 text-xs text-muted-foreground">This screen hold expires automatically after 10 minutes. It does not pause your exam timer.</p></div></div>}
    {ask && <div role="dialog" aria-modal="true" aria-labelledby="kiosk-exit-title" className="fixed inset-0 z-[110] grid place-items-center bg-background/95 p-4"><form className="glass w-full max-w-sm space-y-4 p-6" onSubmit={e => { e.preventDefault(); setError(""); mutation.mutate(); }}><h2 id="kiosk-exit-title" className="text-lg font-bold">Emergency kiosk exit</h2><p className="text-sm text-muted-foreground">Ask IT Admin to enter the separate 6-digit Exit PIN. Your answers remain saved; closing does not submit the exam.</p><label className="block text-sm">Exit PIN<input autoFocus type="password" inputMode="numeric" autoComplete="off" className="field mt-2" maxLength={6} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ""))} /></label>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<div className="flex gap-2"><Btn disabled={pin.length !== 6 || mutation.isPending}>Unlock &amp; close</Btn><Btn type="button" variant="ghost" onClick={() => { setAsk(false); setPin(""); }}>Cancel</Btn></div></form></div>}
  </>;
}
