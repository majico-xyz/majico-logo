import type { EvalManifest, EvalRunSummary, GenerationRecord, HumanVoteLine, PairwiseJudgeResult } from "./types.js";
export declare function buildEvalSummary(input: {
    runId: string;
    models: string[];
    generations: GenerationRecord[];
    pairwise: PairwiseJudgeResult[];
    humanVotes?: HumanVoteLine[];
}): EvalRunSummary;
export declare function formatEvalReportMarkdown(manifest: EvalManifest, summary: EvalRunSummary): string;
export declare function compositeScore(summary: EvalRunSummary, model: string): number;
