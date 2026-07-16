import type {
  EvalManifest,
  EvalRunSummary,
  GenerationRecord,
  HumanVoteLine,
  PairwiseJudgeResult,
} from "./types.js";
import {
  mergeLatestSufficiencyVotes,
  pairwiseVotes,
  sufficiencyVotes,
} from "./human-votes.js";
import { rubricToPercent } from "./judge.js";

function rate(count: number, total: number): number {
  return total === 0 ? 0 : Math.round((count / total) * 1000) / 10;
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
  );
  return sorted[idx] ?? 0;
}

export function buildEvalSummary(input: {
  runId: string;
  models: string[];
  generations: GenerationRecord[];
  pairwise: PairwiseJudgeResult[];
  humanVotes?: HumanVoteLine[];
}): EvalRunSummary {
  const structural: EvalRunSummary["structural"] = {};
  const heuristicsMean: Record<string, number> = {};
  const judgeMean: Record<string, Record<string, number>> = {};

  for (const model of input.models) {
    const rows = input.generations.filter((g) => g.model === model);
    const latencies = rows.map((r) => r.latencyMs).filter((n) => n > 0);
    structural[model] = {
      attempts: rows.length,
      validJsonPct: rate(
        rows.filter((r) => r.structural.validJson).length,
        rows.length
      ),
      sanitizePassPct: rate(
        rows.filter((r) => r.structural.sanitizePass).length,
        rows.length
      ),
      viewBox48Pct: rate(
        rows.filter((r) => r.structural.viewBox48).length,
        rows.length
      ),
      p50LatencyMs: percentile(latencies, 50),
    };

    const heur = rows
      .map((r) => r.heuristics?.overall)
      .filter((n): n is number => typeof n === "number");
    heuristicsMean[model] =
      heur.length === 0
        ? 0
        : Math.round((heur.reduce((a, b) => a + b, 0) / heur.length) * 10) / 10;

    judgeMean[model] = {};
    const judgeIds = new Set<string>();
    for (const row of rows) {
      for (const judgeId of Object.keys(row.judges)) judgeIds.add(judgeId);
    }
    for (const judgeId of judgeIds) {
      const scores = rows
        .map((r) => r.judges[judgeId])
        .filter((s): s is NonNullable<typeof s> => s != null)
        .map(rubricToPercent);
      judgeMean[model]![judgeId] =
        scores.length === 0
          ? 0
          : Math.round(
              (scores.reduce((a, b) => a + b, 0) / scores.length) * 10
            ) / 10;
    }
  }

  const pairwiseWinRate: Record<string, Record<string, number>> = {};
  for (const row of input.pairwise) {
    pairwiseWinRate[row.modelA] ??= {};
    pairwiseWinRate[row.modelB] ??= {};
    if (row.winner === "A") {
      pairwiseWinRate[row.modelA]![row.modelB] =
        (pairwiseWinRate[row.modelA]![row.modelB] ?? 0) + 1;
    } else if (row.winner === "B") {
      pairwiseWinRate[row.modelB]![row.modelA] =
        (pairwiseWinRate[row.modelB]![row.modelA] ?? 0) + 1;
    }
  }
  for (const [model, opponents] of Object.entries(pairwiseWinRate)) {
    for (const [opponent, wins] of Object.entries(opponents)) {
      const total = input.pairwise.filter(
        (p) =>
          (p.modelA === model && p.modelB === opponent) ||
          (p.modelA === opponent && p.modelB === model)
      ).length;
      opponents[opponent] = rate(wins, total);
    }
  }

  let humanWinRate: Record<string, number> | undefined;
  const pairwiseHuman = input.humanVotes?.length
    ? pairwiseVotes(input.humanVotes)
    : [];
  if (pairwiseHuman.length) {
    humanWinRate = {};
    for (const vote of pairwiseHuman) {
      if (vote.pickedModel) {
        humanWinRate[vote.pickedModel] =
          (humanWinRate[vote.pickedModel] ?? 0) + 1;
      }
    }
    const totalPicks = pairwiseHuman.filter((v) => v.pick !== "tie").length;
    for (const model of Object.keys(humanWinRate)) {
      humanWinRate[model] = rate(humanWinRate[model]!, totalPicks);
    }
  }

  let humanSufficiencyRate: Record<string, number> | undefined;
  const sufficiencyHuman = input.humanVotes?.length
    ? [
        ...mergeLatestSufficiencyVotes(
          sufficiencyVotes(input.humanVotes)
        ).values(),
      ]
    : [];
  if (sufficiencyHuman.length) {
    humanSufficiencyRate = {};
    for (const model of input.models) {
      const modelVotes = sufficiencyHuman.filter((v) => v.model === model);
      const sufficient = modelVotes.filter((v) => v.sufficient).length;
      humanSufficiencyRate[model] = rate(sufficient, modelVotes.length);
    }
  }

  return {
    runId: input.runId,
    models: input.models,
    structural,
    heuristicsMean,
    judgeMean,
    pairwiseWinRate,
    humanWinRate,
    humanSufficiencyRate,
  };
}

export function formatEvalReportMarkdown(
  manifest: EvalManifest,
  summary: EvalRunSummary
): string {
  const lines = [
    `# Logo eval report — ${manifest.runId}`,
    "",
    `Cases: ${manifest.cases.length} | Models: ${manifest.models.join(", ")}`,
    `Judges: ${manifest.judgeModels.join(", ")}`,
    "",
    "## Structural gates",
    "",
    "| Model | Attempts | Valid JSON % | Sanitize % | viewBox 48 % | p50 ms |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
  ];

  for (const model of summary.models) {
    const s = summary.structural[model];
    if (!s) continue;
    lines.push(
      `| ${model} | ${s.attempts} | ${s.validJsonPct} | ${s.sanitizePassPct} | ${s.viewBox48Pct} | ${s.p50LatencyMs} |`
    );
  }

  lines.push("", "## Heuristic mean (0–100)", "");
  for (const model of summary.models) {
    lines.push(`- **${model}**: ${summary.heuristicsMean[model] ?? 0}`);
  }

  lines.push("", "## Oracle judge mean (overall %)", "");
  for (const model of summary.models) {
    const judges = summary.judgeMean[model] ?? {};
    const parts = Object.entries(judges).map(([j, v]) => `${j}: ${v}%`);
    lines.push(`- **${model}**: ${parts.join(", ") || "—"}`);
  }

  if (Object.keys(summary.pairwiseWinRate).length > 0) {
    lines.push("", "## Pairwise win rate vs opponent (%)", "");
    for (const [model, opponents] of Object.entries(summary.pairwiseWinRate)) {
      const parts = Object.entries(opponents).map(([o, v]) => `vs ${o}: ${v}%`);
      lines.push(`- **${model}**: ${parts.join("; ")}`);
    }
  }

  if (summary.humanWinRate) {
    lines.push("", "## Human blind review win rate (%)", "");
    for (const [model, pct] of Object.entries(summary.humanWinRate)) {
      lines.push(`- **${model}**: ${pct}%`);
    }
  }

  if (summary.humanSufficiencyRate) {
    lines.push("", "## Human sufficiency rate (%)", "");
    for (const [model, pct] of Object.entries(summary.humanSufficiencyRate)) {
      lines.push(`- **${model}**: ${pct}% sufficient`);
    }
  }

  lines.push(
    "",
    "## Human review",
    "",
    `Open the scoring UI: \`bun run logo:eval-serve -- --run ${manifest.runId}\``,
    "Rate each generation as **sufficient** or **insufficient** for the brand brief.",
    ""
  );
  return lines.join("\n");
}

export function compositeScore(summary: EvalRunSummary, model: string): number {
  const structural = summary.structural[model];
  const heur = summary.heuristicsMean[model] ?? 0;
  const judgeEntries = Object.values(summary.judgeMean[model] ?? {});
  const judge =
    judgeEntries.length === 0
      ? 0
      : judgeEntries.reduce((a, b) => a + b, 0) / judgeEntries.length;

  const structPct =
    structural == null
      ? 0
      : (structural.validJsonPct +
          structural.sanitizePassPct +
          structural.viewBox48Pct) /
        3;

  return Math.round((structPct * 0.25 + heur * 0.2 + judge * 0.55) * 10) / 10;
}
