import type { EvalCase } from "./types.js";
import type { RlhfCase } from "./rlhf-types.js";
export declare function dedupeCasesByPrompt(cases: RlhfCase[]): RlhfCase[];
export declare function sampleRlhfCases(input: {
    dataDir: string;
    brandCount: number;
    seed: number;
    preferEval?: boolean;
}): RlhfCase[];
export declare function buildVariantPrompt(caseInfo: EvalCase, variantIndex: number): string;
export declare function variantId(index: number): string;
/** Default temperature ladder for 10 variants (matches prod base 0.4). */
export declare const RLHF_VARIANT_TEMPERATURES: readonly [0.35, 0.375, 0.4, 0.425, 0.45, 0.475, 0.5, 0.525, 0.55, 0.575];
export declare function temperatureForVariant(index: number): number;
