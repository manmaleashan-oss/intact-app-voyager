ALTER TABLE public.class_quizzes ADD COLUMN paused_at timestamptz;
CREATE OR REPLACE FUNCTION public.bot_server_control(p_action text,p_target text,p_value integer DEFAULT NULL) RETURNS integer LANGUAGE plpgsql SET search_path=public AS $$
DECLARE s public.exam_settings; q public.class_quizzes; n integer:=0; elapsed interval;
BEGIN
 SELECT * INTO s FROM public.exam_settings WHERE id=1 FOR UPDATE;
 IF p_action='traffic' AND p_target IN ('pause','resume') THEN
  UPDATE public.exam_settings SET traffic_paused=(p_target='pause'),updated_at=now() WHERE id=1; RETURN 1;
 ELSIF p_action='cohort' AND (p_value IN (20,40,60,80) OR p_value IS NULL) THEN
  UPDATE public.exam_settings SET expected_concurrency=p_value,updated_at=now() WHERE id=1; RETURN 1;
 ELSIF p_action NOT IN ('pause','resume','extend') THEN RAISE EXCEPTION 'Invalid control'; END IF;
 IF p_action='extend' AND (p_value IS NULL OR p_value NOT IN (5,10)) THEN RAISE EXCEPTION 'Choose 5 or 10 minutes'; END IF;
 IF p_target='director' THEN
  IF NOT s.exam_live OR s.practice_mode OR s.results_published THEN RAISE EXCEPTION 'No live official Director exam'; END IF;
  IF p_action='extend' THEN
   PERFORM public.extend_exam_minutes(p_value);
   SELECT count(*) INTO n FROM public.exam_attempts WHERE round=s.current_round AND bank_id IN (s.active_bank_id,s.social_bank_id) AND status='in_progress';
  ELSIF p_action='pause' THEN
   UPDATE public.exam_attempts SET paused_at=now(),pause_reason='director' WHERE round=s.current_round AND bank_id IN (s.active_bank_id,s.social_bank_id) AND status='in_progress' AND paused_at IS NULL AND deadline_at>now(); GET DIAGNOSTICS n=ROW_COUNT;
  ELSE
   UPDATE public.exam_attempts SET deadline_at=deadline_at+(now()-paused_at),paused_at=NULL,pause_reason=NULL,last_seen_at=now() WHERE round=s.current_round AND bank_id IN (s.active_bank_id,s.social_bank_id) AND status='in_progress' AND paused_at IS NOT NULL AND pause_reason='director'; GET DIAGNOSTICS n=ROW_COUNT;
  END IF;
  UPDATE public.offline_exam_receipts r SET deadline_at=a.deadline_at FROM public.exam_attempts a WHERE r.attempt_id=a.id AND r.kind='exam' AND r.received_at IS NULL AND a.round=s.current_round AND a.bank_id IN(s.active_bank_id,s.social_bank_id) AND a.status='in_progress';
 ELSE
  SELECT * INTO q FROM public.class_quizzes WHERE id=p_target::uuid FOR UPDATE;
  IF NOT FOUND OR q.status<>'live' OR q.results_released THEN RAISE EXCEPTION 'No live class test'; END IF;
  IF p_action='pause' THEN
   IF q.paused_at IS NOT NULL THEN RETURN 0; END IF;
   UPDATE public.class_quizzes SET paused_at=now() WHERE id=q.id; RETURN 1;
  ELSIF p_action='resume' THEN
   IF q.paused_at IS NULL THEN RETURN 0; END IF;
   elapsed:=now()-q.paused_at;
   UPDATE public.quiz_attempts SET deadline_at=deadline_at+elapsed WHERE quiz_id=q.id AND status='in_progress' AND deadline_at>q.paused_at; GET DIAGNOSTICS n=ROW_COUNT;
   UPDATE public.class_quizzes SET paused_at=NULL,created_at=created_at+elapsed WHERE id=q.id;
  ELSE
   n:=public.quiz_extend_time(q.id,NULL,p_value);
  END IF;
  UPDATE public.offline_exam_receipts r SET deadline_at=a.deadline_at FROM public.quiz_attempts a WHERE r.attempt_id=a.id AND r.kind='quiz' AND r.received_at IS NULL AND a.quiz_id=q.id AND a.status='in_progress';
 END IF;
 RETURN n;
END; $$;
REVOKE ALL ON FUNCTION public.bot_server_control(text,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bot_server_control(text,text,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.bot_server_status() RETURNS jsonb LANGUAGE sql SET search_path=public AS $$
 SELECT jsonb_build_object('at',now(),'trafficPaused',s.traffic_paused,'cohort',s.expected_concurrency,'metrics',public.server_metrics(),'online',(SELECT count(*) FROM public.registered_students r WHERE greatest(r.last_ping_at,(SELECT max(a.last_seen_at) FROM public.exam_attempts a WHERE a.student_code=r.student_code),(SELECT max(a.last_seen_at) FROM public.quiz_attempts a WHERE a.student_code=r.student_code))>now()-interval '90 seconds'),'director',jsonb_build_object('live',s.exam_live,'round',s.current_round,'writing',(SELECT count(*) FROM public.exam_attempts a WHERE a.round=s.current_round AND a.bank_id IN(s.active_bank_id,s.social_bank_id) AND a.status='in_progress'),'submitted',(SELECT count(*) FROM public.exam_attempts a WHERE a.round=s.current_round AND a.bank_id IN(s.active_bank_id,s.social_bank_id) AND a.status='submitted'),'paused',(SELECT count(*) FROM public.exam_attempts a WHERE a.round=s.current_round AND a.bank_id IN(s.active_bank_id,s.social_bank_id) AND a.status='in_progress' AND a.paused_at IS NOT NULL)),'quizzes',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',q.id,'title',q.title,'paused',q.paused_at IS NOT NULL,'writing',(SELECT count(*) FROM public.quiz_attempts a WHERE a.quiz_id=q.id AND a.status='in_progress'),'submitted',(SELECT count(*) FROM public.quiz_attempts a WHERE a.quiz_id=q.id AND a.status='submitted'),'recentSync',(SELECT max(a.last_seen_at) FROM public.quiz_attempts a WHERE a.quiz_id=q.id))) FROM (SELECT * FROM public.class_quizzes WHERE status='live' ORDER BY created_at DESC LIMIT 10) q),'[]'::jsonb)) FROM public.exam_settings s WHERE s.id=1;
$$;
REVOKE ALL ON FUNCTION public.bot_server_status() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bot_server_status() TO service_role;
DO $$ DECLARE body text; BEGIN
 SELECT pg_get_functiondef('public.deliver_offline_exam(uuid,text,uuid,jsonb,timestamptz,text,integer)'::regprocedure) INTO body;
 body:=replace(body,'IF qa.deadline_at IS DISTINCT FROM r.deadline_at OR locked THEN','IF qa.deadline_at IS DISTINCT FROM r.deadline_at OR locked OR q.paused_at IS NOT NULL THEN');
 EXECUTE body;
END $$;