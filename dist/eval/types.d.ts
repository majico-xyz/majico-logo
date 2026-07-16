export type StructuralMetrics = {
    validJson: boolean;
    sanitizePass: boolean;
    viewBox48: boolean;
    underSizeCap: boolean;
    latencyMs: number;
    error?: string;
    svg?: string | null;
};
export type EvalCaseSource = "golden" | "eval-holdout";
export type EvalCase = {
    id: string;
    source: EvalCaseSource;
    productName: string;
    brandStory: string;
    positioning: string;
    primaryArchetype: string;
    secondaryArchetype: string | null;
    /** Full user prompt sent to the generator (for reproducibility). */
    userPrompt: string;
};
export type HeuristicScore = {
    pathCount: number;
    elementCount: number;
    pathDataLength: number;
    monochrome: boolean;
    /** 0–100 — simpler marks score higher. */
    simplicity: number;
    /** 0–100 — keyword overlap with archetype / brand story. */
    brandKeywordFit: number;
    /** 0–100 weighted composite. */
    overall: number;
};
export type JudgeRubricScore = {
    brand_fit: number;
    simplicity: number;
    archetype_alignment: number;
    technical_svg_quality: number;
    overall: number;
    rationale: string;
};
export type GenerationRecord = {
    caseId: string;
    model: string;
    svg: string | null;
    latencyMs: number;
    structural: StructuralMetrics;
    heuristics: HeuristicScore | null;
    judges: Record<string, JudgeRubricScore | null>;
    error?: string;
};
export type PairwiseJudgeResult = {
    caseId: string;
    modelA: string;
    modelB: string;
    judgeModel: string;
    winner: "A" | "B" | "tie";
    confidence: number;
    rationale: string;
};
/** Legacy blind A/B pairwise vote (one row per case). */
export type HumanVote = {
    votedAt: string;
    caseId: string;
    modelA: string;
    modelB: string;
    pick: "left" | "right" | "tie";
    pickedModel: string | null;
    rubric?: Partial<JudgeRubricScore>;
    reviewer?: string;
};
/** Per-model pass/fail: is this logo sufficient for the brand brief? */
export type HumanSufficiencyVote = {
    runId: string;
    caseId: string;
    model: string;
    sufficient: boolean;
    timestamp: string;
    reviewer?: string;
};
/** @deprecated Legacy rows in human-votes.jsonl before human-sufficiency.jsonl split. */
export type LegacyHumanSufficiencyVote = {
    type: "sufficiency";
    ratedAt: string;
    caseId: string;
    model: string;
    sufficient: boolean;
    reviewer?: string;
};
export type HumanVoteLine = HumanVote | HumanSufficiencyVote | LegacyHumanSufficiencyVote;
export type EvalManifest = {
    runId: string;
    createdAt: string;
    models: string[];
    judgeModels: string[];
    cases: EvalCase[];
    /** Blind review pairs for human scoring. */
    reviewPairs: Array<{
        caseId: string;
        modelA: string;
        modelB: string;
        leftModel: string;
        rightModel: string;
    }>;
};
export type EvalRunSummary = {
    runId: string;
    models: string[];
    structural: Record<string, {
        attempts: number;
        validJsonPct: number;
        sanitizePassPct: number;
        viewBox48Pct: number;
        p50LatencyMs: number;
    }>;
    heuristicsMean: Record<string, number>;
    judgeMean: Record<string, Record<string, number>>;
    pairwiseWinRate: Record<string, Record<string, number>>;
    humanWinRate?: Record<string, number>;
    /** % of human sufficiency ratings marked sufficient, per model. */
    humanSufficiencyRate?: Record<string, number>;
};
