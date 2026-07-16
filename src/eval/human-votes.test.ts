import { describe, expect, it } from "vitest";
import {
  computeSufficiencyStats,
  countFullyRatedCases,
  createSufficiencyVote,
  isCaseFullyRated,
  isSufficiencyVote,
  mergeLatestSufficiencyVotes,
  parseHumanVoteLines,
  parseSufficiencyLines,
  sufficiencyVotes,
} from "./human-votes.js";
import { buildEvalSummary } from "./report.js";

describe("human sufficiency votes", () => {
  const runId = "2026-06-22-ollama-v2";

  const legacyMixed = parseHumanVoteLines(
    [
      JSON.stringify({
        type: "sufficiency",
        ratedAt: "2026-06-23T10:00:00.000Z",
        caseId: "nurseflow",
        model: "majico-logo-4b",
        sufficient: true,
      }),
      JSON.stringify({
        votedAt: "2026-06-22T09:00:00.000Z",
        caseId: "ledgerlane",
        modelA: "majico-logo-4b",
        modelB: "majico-logo-9b",
        pick: "left",
        pickedModel: "majico-logo-4b",
      }),
    ].join("\n")
  );

  const canonical = parseSufficiencyLines(
    [
      JSON.stringify(
        createSufficiencyVote({
          runId,
          caseId: "nurseflow",
          model: "majico-logo-4b",
          sufficient: true,
        })
      ),
      JSON.stringify(
        createSufficiencyVote({
          runId,
          caseId: "nurseflow",
          model: "majico-logo-9b",
          sufficient: false,
        })
      ),
      JSON.stringify(
        createSufficiencyVote({
          runId,
          caseId: "nurseflow",
          model: "majico-logo-4b",
          sufficient: false,
        })
      ),
    ].join("\n"),
    runId
  );

  it("parses sufficiency and legacy pairwise lines", () => {
    expect(legacyMixed).toHaveLength(2);
    expect(sufficiencyVotes(legacyMixed)).toHaveLength(1);
    expect(isSufficiencyVote(legacyMixed[0]!)).toBe(true);
    expect(isSufficiencyVote(legacyMixed[1]!)).toBe(false);
  });

  it("parses canonical human-sufficiency.jsonl schema", () => {
    expect(canonical[0]).toMatchObject({
      runId,
      caseId: "nurseflow",
      model: "majico-logo-4b",
      sufficient: true,
    });
    expect(canonical[0]?.timestamp).toBeTruthy();
  });

  it("mergeLatestSufficiencyVotes keeps the latest rating per case×model", () => {
    const latest = mergeLatestSufficiencyVotes(canonical);
    expect(latest.get("nurseflow:majico-logo-4b")?.sufficient).toBe(false);
  });

  it("tracks case completion per model", () => {
    const latest = [...mergeLatestSufficiencyVotes(canonical).values()];
    expect(
      isCaseFullyRated(
        "nurseflow",
        ["majico-logo-4b", "majico-logo-9b"],
        latest
      )
    ).toBe(true);
    expect(
      countFullyRatedCases(
        [
          {
            caseId: "nurseflow",
            models: ["majico-logo-4b", "majico-logo-9b"],
          },
          {
            caseId: "ledgerlane",
            models: ["majico-logo-4b", "majico-logo-9b"],
          },
        ],
        latest
      )
    ).toBe(1);
  });

  it("aggregates sufficiency rate and per-model progress", () => {
    const latest = [...mergeLatestSufficiencyVotes(canonical).values()];
    const stats = computeSufficiencyStats(
      latest,
      ["majico-logo-4b", "majico-logo-9b"],
      15
    );
    expect(stats.byModel["majico-logo-4b"]).toMatchObject({
      rated: 1,
      sufficient: 0,
      rate: 0,
    });
    expect(stats.byModel["majico-logo-9b"]).toMatchObject({
      rated: 1,
      sufficient: 0,
      rate: 0,
    });
    expect(stats.totalCases).toBe(15);
    expect(stats.casesFullyRated).toBe(1);
  });

  it("includes humanSufficiencyRate in eval summary", () => {
    const summary = buildEvalSummary({
      runId: "test",
      models: ["majico-logo-4b", "majico-logo-9b"],
      generations: [],
      pairwise: [],
      humanVotes: [...legacyMixed, ...canonical.map((v) => ({ ...v }))],
    });
    expect(summary.humanSufficiencyRate).toBeDefined();
    expect(summary.humanWinRate).toEqual({
      "majico-logo-4b": 100,
    });
  });
});
