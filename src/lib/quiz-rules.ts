/** Class quizzes: a teacher's own short test for chosen sections, separate from the Director's exams. */
export const QUIZ_MAX_WARNINGS = 2;
/** Leaving fullscreen (or switching away) more than twice blocks the student until the teacher re-admits them. */
export const quizShouldBlock = (violations: number) => violations > QUIZ_MAX_WARNINGS;
export const QUIZ_MIN_MINUTES = 5;
export const QUIZ_MAX_MINUTES = 180;
export const QUIZ_MAX_QUESTIONS = 100;
export const QUIZ_ENTRY_SECONDS = 1200;
export const QUIZ_ENTRY_OPTIONS = [600, 1200, 1800, null] as const;
export const QUIZ_ENTRY_WARNING_SECONDS = 120;
/** Existing attempts and teacher-permitted latecomers are not subject to the entry cutoff. */
export function quizEntryState(openedAt: string, windowSec: number | null, time: number, permitted = false, started = false) {
  if (windowSec === null || permitted || started) return { locked: false, warning: false, secondsLeft: null };
  const secondsLeft = Math.max(0, Math.ceil((Date.parse(openedAt) + windowSec * 1000 - time) / 1000));
  return { locked: secondsLeft === 0, warning: secondsLeft > 0 && secondsLeft <= QUIZ_ENTRY_WARNING_SECONDS, secondsLeft };
}
/** "12A" style class label used to target a quiz. */
export const classLabel = (grade: string, section: string) => `${grade}${section}`.toUpperCase();
/** Only students of a chosen section (and the quiz's stream) can see or start the quiz. */
/** A makeup / small-group test (selected_codes set) is limited to those students; unselected students are excluded. */
export const canTakeQuiz = (student: { grade: string; section: string; stream: string; student_code?: string }, quiz: { stream: string; sections: string[]; selected_codes?: string[] | null }) =>
  student.stream === quiz.stream && quiz.sections.includes(classLabel(student.grade, student.section))
  && (!quiz.selected_codes || (!!student.student_code && quiz.selected_codes.includes(student.student_code)));
/** Bonus (awarded) questions give full marks to everyone who sat the test. */
export function quizScore(questions: { id: string; answer: number; marks: number }[], answers: Record<string, number>, bonus: readonly string[] = []) {
  let score = 0, total = 0;
  for (const q of questions) { total += q.marks; if (answers[q.id] === q.answer || bonus.includes(q.id)) score += q.marks; }
  return { score, total };
}
export const QUIZ_EXTEND_MINUTES = [5, 10] as const;
/** One class test may carry up to 4 different papers of the same subject, mixed across students. */
export const QUIZ_MAX_PAPERS = 4;
export type QuizPaper<Q> = { questions: Q[]; given: string | null };
/** Paper 0 is the test's own paper; extra papers follow in the order the teacher picked them. */
export function quizPapers<Q>(quiz: { questions: unknown; given: string | null; extra_papers?: unknown }): QuizPaper<Q>[] {
  const extra = Array.isArray(quiz.extra_papers) ? quiz.extra_papers as { questions?: unknown; given?: string | null }[] : [];
  return [{ questions: quiz.questions as Q[], given: quiz.given }, ...extra.map((p) => ({ questions: (Array.isArray(p.questions) ? p.questions : []) as Q[], given: p.given ?? null }))];
}
/** A student keeps the paper saved on their attempt; an unknown number falls back to the main paper. */
export function paperAt<Q>(papers: QuizPaper<Q>[], paper: number): QuizPaper<Q> {
  const first = papers[0];
  if (!first) throw new Error("This test has no paper.");
  return papers[paper] ?? first;
}
/** The next student gets the paper fewest students hold so far (lowest number on a tie), so papers stay evenly mixed. */
export function nextPaper(paperCount: number, given: readonly number[]) {
  let best = 0, least = Infinity;
  for (let p = 0; p < paperCount; p++) {
    const n = given.filter((g) => g === p).length;
    if (n < least) { least = n; best = p; }
  }
  return best;
}
/** Copied banks share question ids, so extra papers get their own ids: bonus marks and reports then touch one paper only. */
export const paperQuestionId = (paper: number, id: string) => (paper === 0 ? id : `p${paper + 1}-${id}`.slice(0, 60));
export const totalMarks = (questions: { marks: number }[]) => questions.reduce((s, q) => s + q.marks, 0);
