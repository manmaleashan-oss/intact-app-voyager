CREATE TABLE public.kiosk_actions (id uuid PRIMARY KEY, action text NOT NULL, target text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.kiosk_actions TO service_role;
REVOKE ALL ON public.kiosk_actions FROM PUBLIC,anon,authenticated;
ALTER TABLE public.kiosk_actions ENABLE ROW LEVEL SECURITY;
CREATE INDEX kiosk_actions_created_idx ON public.kiosk_actions(created_at);