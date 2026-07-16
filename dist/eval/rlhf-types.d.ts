import type { EvalCase, StructuralMetrics } from "./types.js";
export type RlhfCaseSource = "eval-holdout" | "train-sample";
export type RlhfCase = Omit<EvalCase, "source"> & {
    source: RlhfCaseSource;
};
export type RlhfGeneration = {
    caseId: string;
    variantId: string;
    variantIndex: number;
    model: string;
    prompt: string;
    temperature: number;
    svg: string | null;
    latencyMs: number;
    structural: StructuralMetrics;
    error?: string;
};
export type RlhfManifest = {
    runId: string;
    createdAt: string;
    models: string[];
    variantsPerBrand: number;
    brandCount: number;
    totalGenerations: number;
    cases: RlhfCase[];
    temperatures: number[];
    schema: "multi-sufficient";
};
/** Human preference: all sufficient variants for one brand × model. */
export type RlhfPreferenceVote = {
    type: "rlhf-preference";
    runId: string;
    caseId: string;
    model: string;
    /** Variant ids marked sufficient (0..N). */
    sufficientVariantIds: string[];
    timestamp: string;
    reviewer?: string;
};
/** Legacy vote shape (best-of-n); normalized on read. */
export type LegacyRlhfPreferenceVote = Omit<RlhfPreferenceVote, "sufficientVariantIds"> & {
    chosenVariantId?: string;
    ranking?: string[];
    sufficient?: Record<string, boolean>;
};
export type RlhfPreferenceLine = RlhfPreferenceVote | LegacyRlhfPreferenceVote;
/** Exported row for DPO / preference training. */
export type RlhfPreferenceExport = {
    runId: string;
    caseId: string;
    model: string;
    prompt: string;
    /** All sufficient completions (positive labels). */
    chosen: string[];
    /** Non-selected completions (negative labels). */
    rejected: string[];
    /** Cartesian pairs: each sufficient beats each rejected. */
    pairs: Array<{
        chosen: string;
        rejected: string;
    }>;
    metadata: {
        sufficientVariantIds: string[];
        rejectedVariantIds: string[];
        reviewer?: string;
        timestamp: string;
    };
};
