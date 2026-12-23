DO $$ DECLARE body text; BEGIN
 SELECT pg_get_functiondef('public.bot_server_control(text,text,integer)'::regprocedure) INTO body;
 body:=replace(body,'IF p_action=''extend'' THEN
   PERFORM public.extend_exam_minutes(p_value);','IF p_action IN (''pause'',''resume'') AND s.auto_schedule THEN RAISE EXCEPTION ''Turn automatic scheduling off before manual pause/resume''; END IF;
  IF p_action=''extend'' THEN
   PERFORM public.extend_exam_minutes(p_value);');
 body:=replace(body,'SET paused_at=NULL,created_at=created_at+elapsed','SET paused_at=NULL,entry_window_sec=CASE WHEN entry_window_sec IS NULL THEN NULL ELSE entry_window_sec+ceil(extract(epoch FROM elapsed))::integer END');
 EXECUTE body;
END $$;
CREATE OR REPLACE FUNCTION public.protect_paused_quiz() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE q public.class_quizzes;
BEGIN
 SELECT * INTO q FROM public.class_quizzes WHERE id=NEW.quiz_id FOR SHARE;
 IF q.status='live' AND q.paused_at IS NOT NULL THEN
  IF TG_OP='INSERT' THEN RAISE EXCEPTION 'This test is paused'; END IF;
  IF OLD.status='in_progress' AND NEW.status<>'in_progress' THEN RAISE EXCEPTION 'This test is paused'; END IF;
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.protect_paused_quiz() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.protect_paused_quiz() TO service_role;
CREATE TRIGGER protect_paused_quiz BEFORE INSERT OR UPDATE ON public.quiz_attempts FOR EACH ROW EXECUTE FUNCTION public.protect_paused_quiz();