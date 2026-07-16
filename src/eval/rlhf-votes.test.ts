import { describe, expect, it } from "vitest";
import { exportRlhfPreferences, parseRlhfPreferenceLines } from "./rlhf-votes.js";
import type { RlhfGeneration, RlhfPreferenceVote } from "./rlhf-types.js";

function gen(
  variantId: string,
  svg: string,
  temperature: number
): RlhfGeneration {
  return {
    caseId: "c1",
    variantId,
    variantIndex: Number(variantId.slice(1)),
    model: "majico-logo-4b",
    prompt: "prompt for brand",
    temperature,
    svg,
    latencyMs: 100,
    structural: {
      validJson: true,
      sanitizePass: true,
      viewBox48: true,
      underSizeCap: true,
      latencyMs: 100,
      svg,
    },
  };
}

describe("exportRlhfPreferences", () => {
  const generations: RlhfGeneration[] = [
    gen("v0", "<svg viewBox='0 0 48 48'/>", 0.35),
    gen("v1", "<svg viewBox='0 0 48 48' id='b'/>", 0.4),
    gen("v2", "<svg viewBox='0 0 48 48' id='c'/>", 0.45),
  ];

  it("exports multi-positive chosen/rejected and cartesian pairs", () => {
    const vote: RlhfPreferenceVote = {
      type: "rlhf-preference",
      runId: "run-1",
      caseId: "c1",
      model: "majico-logo-4b",
      sufficientVariantIds: ["v0", "v2"],
      timestamp: "2026-06-23T00:00:00.000Z",
    };

    const rows = exportRlhfPreferences({
      runId: "run-1",
      votes: [vote],
      generations,
    });
    expect(rows).toHaveLength(1);
    const row = rows[0]!;
    expect(row.chosen).toHaveLength(2);
    expect(row.rejected).toHaveLength(1);
    expect(row.pairs).toHaveLength(2);
    expect(row.metadata.sufficientVariantIds).toEqual(["v0", "v2"]);
    expect(row.metadata.rejectedVariantIds).toEqual(["v1"]);
  });

  it("allows zero sufficient selections", () => {
    const vote: RlhfPreferenceVote = {
      type: "rlhf-preference",
      runId: "run-1",
      caseId: "c1",
      model: "majico-logo-4b",
      sufficientVariantIds: [],
      timestamp: "2026-06-23T00:00:00.000Z",
    };

    const rows = exportRlhfPreferences({
      runId: "run-1",
      votes: [vote],
      generations,
    });
    expect(rows[0]!.chosen).toHaveLength(0);
    expect(rows[0]!.rejected).toHaveLength(3);
    expect(rows[0]!.pairs).toHaveLength(0);
  });

  it("normalizes legacy chosenVariantId votes on read", () => {
    const legacy = JSON.stringify({
      type: "rlhf-preference",
      runId: "run-1",
      caseId: "c1",
      model: "majico-logo-4b",
      chosenVariantId: "v1",
      timestamp: "2026-06-23T00:00:00.000Z",
    });
    const votes = parseRlhfPreferenceLines(legacy);
    expect(votes[0]!.sufficientVariantIds).toEqual(["v1"]);
  });
});
