import { describe, expect, it } from "vitest";
import { nextPaper, paperAt, paperQuestionId, quizPapers, quizScore, QUIZ_MAX_PAPERS } from "../lib/quiz-rules";

type Q = { id: string; answer: number; marks: number };
const main: Q[] = [{ id: "q1", answer: 0, marks: 1 }];
const second: Q[] = [{ id: "p2-q1", answer: 3, marks: 1 }];
const quiz = { questions: main, given: null, extra_papers: [{ bank_id: "b", questions: second, given: "g = 10" }] };

describe("several papers in one class test", () => {
  it("allows at most 4 papers", () => {
    expect(QUIZ_MAX_PAPERS).toBe(4);
  });
  it("gives student A paper 1, student B paper 2 and comes back round after the last paper", () => {
    const given: number[] = [];
    for (let i = 0; i < 6; i++) given.push(nextPaper(4, given));
    expect(given).toEqual([0, 1, 2, 3, 0, 1]);
  });
  it("refills the paper a reset student gave up", () => {
    expect(nextPaper(4, [0, 2, 3])).toBe(1);
  });
  it("keeps a single-paper test on its only paper", () => {
    expect(quizPapers<Q>({ questions: main, given: null })).toHaveLength(1);
    expect(nextPaper(1, [0, 0, 0])).toBe(0);
  });
  it("marks each student against their own paper's key", () => {
    const papers = quizPapers<Q>(quiz);
    expect(quizScore(paperAt(papers, 0).questions, { q1: 0 })).toEqual({ score: 1, total: 1 });
    expect(quizScore(paperAt(papers, 1).questions, { "p2-q1": 0 })).toEqual({ score: 0, total: 1 });
    expect(paperAt(papers, 1).given).toBe("g = 10");
  });
  it("keeps question ids of copied papers apart", () => {
    expect(paperQuestionId(0, "q1")).toBe("q1");
    expect(paperQuestionId(1, "q1")).toBe("p2-q1");
  });
});
