import { describe, expect, it } from "vitest";
import {
  passesStructuralGates,
  variantPassesAutoSelectGates,
} from "./rlhf-auto-select.js";
import type { EvalCase } from "./types.js";

const caseInfo: EvalCase = {
  id: "test-brand",
  source: "golden",
  productName: "NurseFlow",
  brandStory: "A caring healthcare workflow platform.",
  positioning: "Trusted clinical companion",
  primaryArchetype: "caregiver",
  secondaryArchetype: "sage",
  userPrompt: "prompt",
};

const goodSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M8 8h32v32H8z" fill="currentColor"/></svg>`;

describe("passesStructuralGates", () => {
  it("requires all structural checks", () => {
    expect(
      passesStructuralGates({
        validJson: true,
        sanitizePass: true,
        viewBox48: true,
        underSizeCap: true,
        latencyMs: 1,
      })
    ).toBe(true);
    expect(
      passesStructuralGates({
        validJson: true,
        sanitizePass: true,
        viewBox48: false,
        underSizeCap: true,
        latencyMs: 1,
      })
    ).toBe(false);
  });
});

describe("variantPassesAutoSelectGates", () => {
  it("rejects missing svg", () => {
    expect(
      variantPassesAutoSelectGates(
        {
          svg: null,
          structural: {
            validJson: false,
            sanitizePass: false,
            viewBox48: false,
            underSizeCap: false,
            latencyMs: 0,
          },
        },
        caseInfo
      )
    ).toBe(false);
  });

  it("accepts structurally valid caregiver-themed svg", () => {
    expect(
      variantPassesAutoSelectGates(
        {
          svg: goodSvg,
          structural: {
            validJson: true,
            sanitizePass: true,
            viewBox48: true,
            underSizeCap: true,
            latencyMs: 100,
          },
        },
        caseInfo,
        0
      )
    ).toBe(true);
  });
});
