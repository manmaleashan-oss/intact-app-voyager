CREATE TABLE public.kiosk_config (id integer PRIMARY KEY CHECK(id=1), pin_hash text, pin_cipher text, updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.kiosk_config TO service_role;
REVOKE ALL ON public.kiosk_config FROM PUBLIC,anon,authenticated;
ALTER TABLE public.kiosk_config ENABLE ROW LEVEL SECURITY;
INSERT INTO public.kiosk_config(id) VALUES(1);
CREATE TABLE public.kiosk_devices (student_code text PRIMARY KEY, session_hash text NOT NULL, challenge text NOT NULL, os text NOT NULL, version text NOT NULL, locked boolean NOT NULL DEFAULT false, last_seen_at timestamptz NOT NULL DEFAULT now(), control_session text, frozen_until timestamptz, notice text NOT NULL DEFAULT '', notice_until timestamptz, exit_until timestamptz, pin_failures integer NOT NULL DEFAULT 0, pin_locked_until timestamptz);
CREATE INDEX kiosk_devices_seen_idx ON public.kiosk_devices(last_seen_at DESC);
GRANT ALL ON public.kiosk_devices TO service_role;
REVOKE ALL ON public.kiosk_devices FROM PUBLIC,anon,authenticated;
ALTER TABLE public.kiosk_devices ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.kiosk_try_exit(p_code text,p_session text,p_hash text) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE d public.kiosk_devices; expected text;
BEGIN
SELECT * INTO d FROM public.kiosk_devices WHERE student_code=p_code AND session_hash=p_session FOR UPDATE;
IF NOT FOUND THEN RETURN false; END IF;
IF d.pin_locked_until > now() THEN RETURN false; END IF;
SELECT pin_hash INTO expected FROM public.kiosk_config WHERE id=1;
IF expected IS NOT NULL AND expected=p_hash THEN
UPDATE public.kiosk_devices SET pin_failures=0,pin_locked_until=NULL WHERE student_code=p_code; RETURN true;
END IF;
UPDATE public.kiosk_devices SET pin_failures=CASE WHEN pin_failures>=4 THEN 0 ELSE pin_failures+1 END,pin_locked_until=CASE WHEN pin_failures>=4 THEN now()+interval '15 minutes' ELSE NULL END WHERE student_code=p_code;
RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.kiosk_try_exit(text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.kiosk_try_exit(text,text,text) TO service_role;