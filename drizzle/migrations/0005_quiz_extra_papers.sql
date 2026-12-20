ALTER TABLE public.class_quizzes ADD COLUMN extra_papers jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.quiz_attempts ADD COLUMN paper integer NOT NULL DEFAULT 0;
COMMENT ON COLUMN public.class_quizzes.extra_papers IS 'Papers 2-4 of the same test: [{bank_id, questions, given}]; questions/given hold paper 1';
COMMENT ON COLUMN public.quiz_attempts.paper IS 'Which paper this student got: 0 = main, n = extra_papers[n-1]';
CREATE OR REPLACE FUNCTION public.deliver_offline_exam(p_receipt uuid,p_code text,p_token uuid,p_answers jsonb,p_sealed timestamptz,p_reason text,p_violations integer) RETURNS text LANGUAGE plpgsql SET search_path=public AS $$
DECLARE r public.offline_exam_receipts; a public.exam_attempts; qa public.quiz_attempts; b public.question_banks; q public.class_quizzes; pq jsonb; earned integer; possible integer; v integer; final_status text; sealed timestamptz; locked boolean;
BEGIN
 SELECT * INTO r FROM public.offline_exam_receipts WHERE id=p_receipt AND student_code=p_code AND session_token=p_token FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.registered_students WHERE student_code=p_code AND session_token=p_token::text AND face_verified) THEN RAISE EXCEPTION 'Please sign in again on your authorized device'; END IF;
 IF r.received_at IS NOT NULL THEN RETURN r.reason; END IF;
 IF p_reason NOT IN ('submitted','timeup','blocked') OR p_sealed IS NULL OR p_violations<0 OR p_violations>100 THEN RAISE EXCEPTION 'Invalid offline completion'; END IF;
 -- A device clock is never trusted: a wrong clock must not strand a finished paper, so the time is kept inside the attempt's own window.
 sealed:=greatest(r.issued_at,least(p_sealed,r.deadline_at,now()));
 IF r.kind='exam' THEN
  SELECT * INTO a FROM public.exam_attempts WHERE id=r.attempt_id AND student_code=p_code FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Attempt no longer exists'; END IF;
  SELECT * INTO b FROM public.question_banks WHERE id=a.bank_id;
  locked:=a.results_reset_at IS NOT NULL OR a.practice OR EXISTS(SELECT 1 FROM public.exam_rounds WHERE round=a.round AND archived_at IS NOT NULL) OR EXISTS(SELECT 1 FROM public.exam_settings WHERE id=1 AND results_published);
  -- The school already holds a final result: confirm receipt, keep the device copy for staff, never replace the marks.
  IF a.status='blocked' OR (a.status='submitted' AND (locked OR a.submitted_at<a.deadline_at)) THEN
   UPDATE public.offline_exam_receipts SET received_at=now(),sealed_at=sealed,answers=p_answers,reason=a.status,violations=p_violations WHERE id=r.id;
   RETURN a.status;
  END IF;
  IF a.deadline_at IS DISTINCT FROM r.deadline_at OR locked OR a.paused_at IS NOT NULL THEN RAISE EXCEPTION 'Staff review required; offline answers remain on this device'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_each_text(p_answers) e WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(b.questions) x WHERE x->>'id'=e.key) OR e.value NOT IN ('0','1','2','3')) THEN RAISE EXCEPTION 'Invalid answers'; END IF;
  v:=greatest(a.violations,p_violations); final_status:=CASE WHEN v>=3 OR p_reason='blocked' THEN 'blocked' ELSE 'submitted' END;
  SELECT COALESCE(sum(CASE WHEN (p_answers->>(x->>'id'))::integer=(x->>'answer')::integer OR (x->>'id')=ANY(a.bonus_questions) THEN (x->>'marks')::integer ELSE 0 END),0),COALESCE(sum((x->>'marks')::integer),0) INTO earned,possible FROM jsonb_array_elements(b.questions) x;
  UPDATE public.exam_attempts SET answers=p_answers,status=final_status,score=earned,total=possible,violations=v,submitted_at=sealed,paused_at=NULL,pause_reason=NULL WHERE id=a.id;
  INSERT INTO public.round_results(round,student_code,subject,score_pct) VALUES(a.round,a.student_code,b.subject,CASE WHEN possible>0 THEN round(earned*100.0/possible) ELSE 0 END) ON CONFLICT(round,student_code,subject) DO UPDATE SET score_pct=EXCLUDED.score_pct,updated_at=now();
  INSERT INTO public.exam_events(kind,student_code,round,bank_id,message) VALUES(CASE WHEN final_status='blocked' THEN 'blocked' ELSE 'connection' END,p_code,a.round,a.bank_id,'Offline completion received');
  IF final_status='submitted' AND p_reason='submitted' AND (SELECT count(*) FROM jsonb_object_keys(p_answers))>=10 AND extract(epoch FROM (sealed-a.started_at))>=0 AND extract(epoch FROM (sealed-a.started_at))<(SELECT count(*)*15 FROM jsonb_object_keys(p_answers)) THEN
   INSERT INTO public.exam_events(kind,student_code,round,bank_id,message) VALUES('rush',p_code,a.round,a.bank_id,'Fast offline completion — review exam integrity');
  END IF;
 ELSE
  SELECT * INTO qa FROM public.quiz_attempts WHERE id=r.attempt_id AND student_code=p_code FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Attempt no longer exists'; END IF;
  SELECT * INTO q FROM public.class_quizzes WHERE id=qa.quiz_id;
  -- Each student is marked against the paper they were given (paper 0 = the main paper).
  pq:=CASE WHEN qa.paper>0 THEN COALESCE(q.extra_papers->(qa.paper-1)->'questions',q.questions) ELSE q.questions END;
  locked:=q.results_released OR (q.closed_at IS NOT NULL AND q.closed_at<qa.deadline_at);
  IF qa.status='blocked' OR (qa.status='submitted' AND (locked OR qa.submitted_at<qa.deadline_at)) THEN
   UPDATE public.offline_exam_receipts SET received_at=now(),sealed_at=sealed,answers=p_answers,reason=qa.status,violations=p_violations WHERE id=r.id;
   RETURN qa.status;
  END IF;
  IF qa.deadline_at IS DISTINCT FROM r.deadline_at OR locked THEN RAISE EXCEPTION 'Staff review required; offline answers remain on this device'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_each_text(p_answers) e WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(pq) x WHERE x->>'id'=e.key) OR e.value NOT IN ('0','1','2','3')) THEN RAISE EXCEPTION 'Invalid answers'; END IF;
  v:=greatest(qa.violations,p_violations); final_status:=CASE WHEN v>=3 OR p_reason='blocked' THEN 'blocked' ELSE 'submitted' END;
  SELECT COALESCE(sum(CASE WHEN (p_answers->>(x->>'id'))::integer=(x->>'answer')::integer OR (x->>'id')=ANY(q.bonus_questions) THEN (x->>'marks')::integer ELSE 0 END),0),COALESCE(sum((x->>'marks')::integer),0) INTO earned,possible FROM jsonb_array_elements(pq) x;
  UPDATE public.quiz_attempts SET answers=p_answers,status=final_status,score=earned,total=possible,violations=v,submitted_at=sealed,blocked_at=CASE WHEN final_status='blocked' THEN sealed ELSE NULL END WHERE id=qa.id;
 END IF;
 UPDATE public.offline_exam_receipts SET received_at=now(),sealed_at=sealed,answers=p_answers,reason=final_status,violations=v WHERE id=r.id;
 RETURN final_status;
END; $$;
REVOKE ALL ON FUNCTION public.deliver_offline_exam(uuid,text,uuid,jsonb,timestamptz,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.deliver_offline_exam(uuid,text,uuid,jsonb,timestamptz,text,integer) TO service_role;
