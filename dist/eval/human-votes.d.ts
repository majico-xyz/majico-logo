import type { HumanSufficiencyVote, HumanVote, HumanVoteLine, LegacyHumanSufficiencyVote } from "./types.js";
export declare function isLegacySufficiencyVote(vote: HumanVoteLine): vote is LegacyHumanSufficiencyVote;
export declare function isSufficiencyVote(vote: HumanVoteLine): vote is HumanSufficiencyVote | LegacyHumanSufficiencyVote;
export declare function normalizeSufficiencyVote(vote: HumanSufficiencyVote | LegacyHumanSufficiencyVote, runId: string): HumanSufficiencyVote;
export declare function isPairwiseVote(vote: HumanVoteLine): vote is HumanVote;
export declare function parseHumanVoteLines(raw: string): HumanVoteLine[];
export declare function parseSufficiencyLines(raw: string, runId: string): HumanSufficiencyVote[];
export declare function sufficiencyVotes(lines: HumanVoteLine[]): HumanSufficiencyVote[];
export declare function pairwiseVotes(lines: HumanVoteLine[]): HumanVote[];
export declare function sufficiencyKey(caseId: string, model: string): string;
export declare function mergeLatestSufficiencyVotes(votes: HumanSufficiencyVote[]): Map<string, HumanSufficiencyVote>;
export declare function ratedSufficiencyKeys(votes: HumanSufficiencyVote[]): Set<string>;
export declare function isCaseFullyRated(caseId: string, models: string[], votes: HumanSufficiencyVote[]): boolean;
export declare function countFullyRatedCases(caseModels: Array<{
    caseId: string;
    models: string[];
}>, votes: HumanSufficiencyVote[]): number;
export declare function computeSufficiencyStats(votes: HumanSufficiencyVote[], models: string[], totalCases: number): {
    byModel: Record<string, {
        rated: number;
        sufficient: number;
        insufficient: number;
        total: number;
        rate: number;
    }>;
    totalCases: number;
    totalRatings: number;
    casesFullyRated: number;
};
export declare function computePairwiseHumanStats(votes: HumanVote[]): {
    wins: Record<string, number>;
    ties: number;
    decided: number;
    winRate: Record<string, number>;
    total: number;
};
export declare function createSufficiencyVote(input: {
    runId: string;
    caseId: string;
    model: string;
    sufficient: boolean;
    reviewer?: string;
}): HumanSufficiencyVote;
