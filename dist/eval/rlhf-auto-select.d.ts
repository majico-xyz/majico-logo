import type { EvalCase, StructuralMetrics } from "./types.js";
import type { RlhfGeneration } from "./rlhf-types.js";
/** Minimum heuristic overall (0–100) for auto-select. Override via LOGO_RLHF_AUTO_SELECT_MIN_HEURISTIC. */
export declare const DEFAULT_RLHF_HEURISTIC_MIN = 50;
export declare function resolveRlhfHeuristicMin(): number;
/** Structural gates used in eval reports (valid JSON, sanitize, 48×48 viewBox, size cap). */
export declare function passesStructuralGates(structural: StructuralMetrics): boolean;
/** True when variant has SVG, passes structural gates, and meets heuristic threshold. */
export declare function variantPassesAutoSelectGates(gen: Pick<RlhfGeneration, "svg" | "structural">, caseInfo: EvalCase, heuristicMin?: number): boolean;
