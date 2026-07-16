import type { LegacyRlhfPreferenceVote, RlhfGeneration, RlhfPreferenceExport, RlhfPreferenceLine, RlhfPreferenceVote } from "./rlhf-types.js";
export declare function isRlhfPreferenceVote(line: RlhfPreferenceLine): line is RlhfPreferenceVote | LegacyRlhfPreferenceVote;
export declare function parseRlhfPreferenceLines(raw: string): RlhfPreferenceVote[];
export declare function preferenceKey(caseId: string, model: string): string;
export declare function mergeLatestPreferences(votes: RlhfPreferenceVote[]): Map<string, RlhfPreferenceVote>;
export declare function createRlhfPreferenceVote(input: {
    runId: string;
    caseId: string;
    model: string;
    sufficientVariantIds: string[];
    reviewer?: string;
}): RlhfPreferenceVote;
export declare function exportRlhfPreferences(input: {
    runId: string;
    votes: RlhfPreferenceVote[];
    generations: RlhfGeneration[];
}): RlhfPreferenceExport[];
export declare function countCompletedPreferences(votes: RlhfPreferenceVote[], caseModels: Array<{
    caseId: string;
    model: string;
}>): number;
