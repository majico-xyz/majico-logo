import type {
  HumanSufficiencyVote,
  HumanVote,
  HumanVoteLine,
  LegacyHumanSufficiencyVote,
} from "./types.js";

export function isLegacySufficiencyVote(
  vote: HumanVoteLine
): vote is LegacyHumanSufficiencyVote {
  return (
    "type" in vote &&
    vote.type === "sufficiency" &&
    typeof vote.sufficient === "boolean"
  );
}

export function isSufficiencyVote(
  vote: HumanVoteLine
): vote is HumanSufficiencyVote | LegacyHumanSufficiencyVote {
  if ("pick" in vote) return false;
  if (isLegacySufficiencyVote(vote)) return true;
  return (
    typeof vote.sufficient === "boolean" &&
    typeof vote.model === "string" &&
    typeof vote.caseId === "string"
  );
}

export function normalizeSufficiencyVote(
  vote: HumanSufficiencyVote | LegacyHumanSufficiencyVote,
  runId: string
): HumanSufficiencyVote {
  if (isLegacySufficiencyVote(vote)) {
    return {
      runId,
      caseId: vote.caseId,
      model: vote.model,
      sufficient: vote.sufficient,
      timestamp: vote.ratedAt,
      reviewer: vote.reviewer,
    };
  }
  return {
    runId: vote.runId || runId,
    caseId: vote.caseId,
    model: vote.model,
    sufficient: vote.sufficient,
    timestamp: vote.timestamp,
    reviewer: vote.reviewer,
  };
}

export function isPairwiseVote(vote: HumanVoteLine): vote is HumanVote {
  return "pick" in vote;
}

export function parseHumanVoteLines(raw: string): HumanVoteLine[] {
  return raw
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as HumanVoteLine);
}

export function parseSufficiencyLines(
  raw: string,
  runId: string
): HumanSufficiencyVote[] {
  return raw
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const parsed = JSON.parse(line) as
        HumanSufficiencyVote | LegacyHumanSufficiencyVote;
      return normalizeSufficiencyVote(parsed, runId);
    });
}

export function sufficiencyVotes(
  lines: HumanVoteLine[]
): HumanSufficiencyVote[] {
  return lines
    .filter(isSufficiencyVote)
    .map((v) =>
      normalizeSufficiencyVote(
        v,
        isLegacySufficiencyVote(v) ? "" : (v.runId ?? "")
      )
    );
}

export function pairwiseVotes(lines: HumanVoteLine[]): HumanVote[] {
  return lines.filter(isPairwiseVote);
}

export function sufficiencyKey(caseId: string, model: string): string {
  return `${caseId}:${model}`;
}

export function mergeLatestSufficiencyVotes(
  votes: HumanSufficiencyVote[]
): Map<string, HumanSufficiencyVote> {
  const map = new Map<string, HumanSufficiencyVote>();
  for (const vote of votes) {
    map.set(sufficiencyKey(vote.caseId, vote.model), vote);
  }
  return map;
}

export function ratedSufficiencyKeys(
  votes: HumanSufficiencyVote[]
): Set<string> {
  return new Set(mergeLatestSufficiencyVotes(votes).keys());
}

export function isCaseFullyRated(
  caseId: string,
  models: string[],
  votes: HumanSufficiencyVote[]
): boolean {
  const rated = ratedSufficiencyKeys(
    [...mergeLatestSufficiencyVotes(votes).values()].filter(
      (v) => v.caseId === caseId
    )
  );
  return models.every((model) => rated.has(sufficiencyKey(caseId, model)));
}

export function countFullyRatedCases(
  caseModels: Array<{ caseId: string; models: string[] }>,
  votes: HumanSufficiencyVote[]
): number {
  return caseModels.filter(({ caseId, models }) =>
    isCaseFullyRated(caseId, models, votes)
  ).length;
}

export function computeSufficiencyStats(
  votes: HumanSufficiencyVote[],
  models: string[],
  totalCases: number
) {
  const latest = [...mergeLatestSufficiencyVotes(votes).values()];
  const byModel: Record<
    string,
    {
      rated: number;
      sufficient: number;
      insufficient: number;
      total: number;
      rate: number;
    }
  > = {};

  for (const model of models) {
    const modelVotes = latest.filter((v) => v.model === model);
    const sufficient = modelVotes.filter((v) => v.sufficient).length;
    const rated = modelVotes.length;
    byModel[model] = {
      rated,
      sufficient,
      insufficient: rated - sufficient,
      total: rated,
      rate: rated === 0 ? 0 : Math.round((sufficient / rated) * 1000) / 10,
    };
  }

  const caseModels = new Map<string, Set<string>>();
  for (const vote of latest) {
    caseModels.set(vote.caseId, caseModels.get(vote.caseId) ?? new Set());
    caseModels.get(vote.caseId)!.add(vote.model);
  }

  let casesFullyRated = 0;
  for (const [caseId, ratedModels] of caseModels) {
    if (models.every((m) => ratedModels.has(m))) casesFullyRated += 1;
  }

  return {
    byModel,
    totalCases,
    totalRatings: latest.length,
    casesFullyRated,
  };
}

export function computePairwiseHumanStats(votes: HumanVote[]) {
  const wins: Record<string, number> = {};
  let ties = 0;
  for (const v of votes) {
    if (v.pick === "tie") ties += 1;
    else if (v.pickedModel) {
      wins[v.pickedModel] = (wins[v.pickedModel] ?? 0) + 1;
    }
  }
  const decided = votes.length - ties;
  const winRate: Record<string, number> = {};
  for (const [model, count] of Object.entries(wins)) {
    winRate[model] =
      decided === 0 ? 0 : Math.round((count / decided) * 1000) / 10;
  }
  return { wins, ties, decided, winRate, total: votes.length };
}

export function createSufficiencyVote(input: {
  runId: string;
  caseId: string;
  model: string;
  sufficient: boolean;
  reviewer?: string;
}): HumanSufficiencyVote {
  return {
    runId: input.runId,
    caseId: input.caseId,
    model: input.model,
    sufficient: input.sufficient,
    timestamp: new Date().toISOString(),
    reviewer: input.reviewer,
  };
}
