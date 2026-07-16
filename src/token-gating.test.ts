import { describe, expect, it } from "vitest";
import {
  resolveLogoBatchTokenGate,
  resolveLogoRefineTokenGate,
} from "./token-gating.js";

describe("logo token gating policy", () => {
  it("charges fixed app token cost for logo batch while exposing quiver estimate", () => {
    const snapshot = resolveLogoBatchTokenGate({
      logoModel: "arrow-1.1",
      targetCount: 5,
      pricing: {
        "arrow-1.1": { svg_generate: 20, svg_vectorize: 15 },
      },
    });
    expect(snapshot.requiredTokens).toBe(19);
    expect(snapshot.fixedPolicyTokens).toBe(19);
    expect(snapshot.quiverEstimatedTokens).toBe(417);
  });

  it("charges fixed app token cost for logo refine while exposing quiver estimate", () => {
    const snapshot = resolveLogoRefineTokenGate({
      logoModel: "arrow-1.1",
      shortlistCount: 3,
      pricing: {
        "arrow-1.1": { svg_generate: 20, svg_vectorize: 15 },
      },
    });
    expect(snapshot.requiredTokens).toBe(13);
    expect(snapshot.fixedPolicyTokens).toBe(13);
    expect(snapshot.quiverEstimatedTokens).toBe(251);
  });
});
