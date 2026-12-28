import { normalizeDomain } from "./domain";
import { blockScore, type Report, RUBRIC_VERSION } from "./types";

export type Winner = "a" | "b" | "tie";
export type SignalWinner = Winner | "not-evaluable";

export const DUEL_CARD_ROW_HEIGHT = 35;

export function duelCardSize(rubricVersion: number) {
  return {
    width: 840,
    height: 704 + (rubricVersion === RUBRIC_VERSION ? DUEL_CARD_ROW_HEIGHT : 0),
  };
}

export function pointWinner(a: number, b: number): Winner {
  return a > b ? "a" : a < b ? "b" : "tie";
}

export function duelPath(a: string, b: string) {
  return `/duel/${a}/vs/${b}`;
}

export function normalizeDuel(a: string, b: string) {
  const first = normalizeDomain(a);
  const second = normalizeDomain(b);
  if (first === second) throw new Error("Enter two different domains to compare.");
  return [first, second] as const;
}

export function compareReports(a: Report, b: Report) {
  const signalCounts = { a: 0, b: 0, tie: 0, notEvaluable: 0 };
  const blocks = a.blocks.map((blockA) => {
    const blockB = b.blocks.find((block) => block.id === blockA.id);
    if (!blockB) throw new Error("Reports use different scoring rubrics.");
    const scoreA = blockScore(blockA);
    const scoreB = blockScore(blockB);
    const signals = blockA.checks.map((checkA) => {
      const checkB = blockB.checks.find((check) => check.id === checkA.id);
      if (!checkB || checkA.max !== checkB.max)
        throw new Error("Reports use different scoring rubrics.");
      const winner: SignalWinner =
        checkA.status === "not-evaluable" || checkB.status === "not-evaluable"
          ? "not-evaluable"
          : pointWinner(checkA.points, checkB.points);
      signalCounts[winner === "not-evaluable" ? "notEvaluable" : winner]++;
      return { id: checkA.id, label: checkA.label, max: checkA.max, a: checkA, b: checkB, winner };
    });
    if (signals.length !== blockB.checks.length)
      throw new Error("Reports use different scoring rubrics.");
    return {
      id: blockA.id,
      label: blockA.label,
      scoreA,
      scoreB,
      winner: pointWinner(scoreA, scoreB),
      signals,
    };
  });
  if (blocks.length !== b.blocks.length) throw new Error("Reports use different scoring rubrics.");
  return {
    winner: pointWinner(a.score, b.score),
    delta: Math.abs(a.score - b.score),
    signalCounts,
    blocks,
  };
}
