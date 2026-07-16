import { type QuiverPricingRecord } from "@majico-xyz/quiver";
export type LogoTokenGateSnapshot = {
    requiredTokens: number;
    fixedPolicyTokens: number;
    quiverEstimatedTokens: number;
};
/**
 * Resolves token charge for starting a logo batch.
 * Billing policy is fixed app-side cost; Quiver estimate is diagnostics only.
 */
export declare function resolveLogoBatchTokenGate(args: {
    logoModel: string;
    targetCount: number;
    pricing: QuiverPricingRecord;
}): LogoTokenGateSnapshot;
/**
 * Resolves token charge for a refine request.
 * Billing policy is fixed app-side cost; Quiver estimate is diagnostics only.
 */
export declare function resolveLogoRefineTokenGate(args: {
    logoModel: string;
    shortlistCount: number;
    pricing: QuiverPricingRecord;
}): LogoTokenGateSnapshot;
