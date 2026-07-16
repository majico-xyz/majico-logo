import { scoreLogoHeuristics } from "./heuristics.js";
/** Minimum heuristic overall (0–100) for auto-select. Override via LOGO_RLHF_AUTO_SELECT_MIN_HEURISTIC. */
export const DEFAULT_RLHF_HEURISTIC_MIN = 50;
export function resolveRlhfHeuristicMin() {
    const raw = process.env.LOGO_RLHF_AUTO_SELECT_MIN_HEURISTIC;
    if (raw == null || raw === "")
        return DEFAULT_RLHF_HEURISTIC_MIN;
    const n = Number(raw);
    return Number.isFinite(n) ? n : DEFAULT_RLHF_HEURISTIC_MIN;
}
/** Structural gates used in eval reports (valid JSON, sanitize, 48×48 viewBox, size cap). */
export function passesStructuralGates(structural) {
    return (structural.validJson &&
        structural.sanitizePass &&
        structural.viewBox48 &&
        structural.underSizeCap);
}
/** True when variant has SVG, passes structural gates, and meets heuristic threshold. */
export function variantPassesAutoSelectGates(gen, caseInfo, heuristicMin = DEFAULT_RLHF_HEURISTIC_MIN) {
    if (!gen.svg?.trim())
        return false;
    if (!passesStructuralGates(gen.structural))
        return false;
    const heuristics = scoreLogoHeuristics(gen.svg, caseInfo);
    if (!heuristics)
        return false;
    return heuristics.overall >= heuristicMin;
}
