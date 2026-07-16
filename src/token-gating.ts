import { TOKEN_COST } from "@majico-xyz/tokens";
import {
  estimateQuiverOperationAppTokens,
  type QuiverPricingRecord,
} from "@majico-xyz/quiver";

export type LogoTokenGateSnapshot = {
  requiredTokens: number;
  fixedPolicyTokens: number;
  quiverEstimatedTokens: number;
};

/**
 * Resolves token charge for starting a logo batch.
 * Billing policy is fixed app-side cost; Quiver estimate is diagnostics only.
 */
export function resolveLogoBatchTokenGate(args: {
  logoModel: string;
  targetCount: number;
  pricing: QuiverPricingRecord;
}): LogoTokenGateSnapshot {
  const quiverEstimatedTokens = estimateQuiverOperationAppTokens(
    args.logoModel,
    "svg_generate",
    args.targetCount,
    args.pricing
  );
  const fixedPolicyTokens = TOKEN_COST.LOGO_BATCH;
  return {
    requiredTokens: fixedPolicyTokens,
    fixedPolicyTokens,
    quiverEstimatedTokens,
  };
}

/**
 * Resolves token charge for a refine request.
 * Billing policy is fixed app-side cost; Quiver estimate is diagnostics only.
 */
export function resolveLogoRefineTokenGate(args: {
  logoModel: string;
  shortlistCount: number;
  pricing: QuiverPricingRecord;
}): LogoTokenGateSnapshot {
  const quiverEstimatedTokens = estimateQuiverOperationAppTokens(
    args.logoModel,
    "svg_generate",
    args.shortlistCount,
    args.pricing
  );
  const fixedPolicyTokens = TOKEN_COST.LOGO_REFINE;
  return {
    requiredTokens: fixedPolicyTokens,
    fixedPolicyTokens,
    quiverEstimatedTokens,
  };
}
