import type { EvalCase, JudgeRubricScore, PairwiseJudgeResult } from "./types.js";
export declare function judgeLogoPointwise(judgeModel: string, caseInfo: EvalCase, svg: string, options?: {
    useCloud?: boolean;
}): Promise<JudgeRubricScore | null>;
export declare function judgeLogoPairwise(judgeModel: string, caseInfo: EvalCase, svgA: string, svgB: string, options?: {
    useCloud?: boolean;
}): Promise<Omit<PairwiseJudgeResult, "caseId" | "modelA" | "modelB" | "judgeModel"> | null>;
export declare function rubricToPercent(score: JudgeRubricScore): number;
