import type {
  LegacyRlhfPreferenceVote,
  RlhfGeneration,
  RlhfPreferenceExport,
  RlhfPreferenceLine,
  RlhfPreferenceVote,
} from "./rlhf-types.js";

export function isRlhfPreferenceVote(
  line: RlhfPreferenceLine
): line is RlhfPreferenceVote | LegacyRlhfPreferenceVote {
  return line.type === "rlhf-preference";
}

function normalizeVote(
  raw: RlhfPreferenceVote | LegacyRlhfPreferenceVote
): RlhfPreferenceVote {
  if ("sufficientVariantIds" in raw && raw.sufficientVariantIds?.length) {
    return {
      type: "rlhf-preference",
      runId: raw.runId,
      caseId: raw.caseId,
      model: raw.model,
      sufficientVariantIds: [...new Set(raw.sufficientVariantIds)],
      timestamp: raw.timestamp,
      reviewer: raw.reviewer,
    };
  }

  const legacy = raw as LegacyRlhfPreferenceVote;
  if (legacy.sufficient && Object.keys(legacy.sufficient).length > 0) {
    const sufficientVariantIds = Object.entries(legacy.sufficient)
      .filter(([, ok]) => ok)
      .map(([id]) => id);
    return {
      type: "rlhf-preference",
      runId: raw.runId,
      caseId: raw.caseId,
      model: raw.model,
      sufficientVariantIds,
      timestamp: raw.timestamp,
      reviewer: raw.reviewer,
    };
  }

  if (legacy.chosenVariantId) {
    return {
      type: "rlhf-preference",
      runId: raw.runId,
      caseId: raw.caseId,
      model: raw.model,
      sufficientVariantIds: [legacy.chosenVariantId],
      timestamp: raw.timestamp,
      reviewer: raw.reviewer,
    };
  }

  return {
    type: "rlhf-preference",
    runId: raw.runId,
    caseId: raw.caseId,
    model: raw.model,
    sufficientVariantIds: [],
    timestamp: raw.timestamp,
    reviewer: raw.reviewer,
  };
}

export function parseRlhfPreferenceLines(raw: string): RlhfPreferenceVote[] {
  return raw
    .split("\n")
    .filter(Boolean)
    .map((line) =>
      normalizeVote(
        JSON.parse(line) as RlhfPreferenceVote | LegacyRlhfPreferenceVote
      )
    );
}

export function preferenceKey(caseId: string, model: string): string {
  return `${caseId}:${model}`;
}

export function mergeLatestPreferences(
  votes: RlhfPreferenceVote[]
): Map<string, RlhfPreferenceVote> {
  const map = new Map<string, RlhfPreferenceVote>();
  for (const vote of votes) {
    map.set(preferenceKey(vote.caseId, vote.model), vote);
  }
  return map;
}

export function createRlhfPreferenceVote(input: {
  runId: string;
  caseId: string;
  model: string;
  sufficientVariantIds: string[];
  reviewer?: string;
}): RlhfPreferenceVote {
  return {
    type: "rlhf-preference",
    runId: input.runId,
    caseId: input.caseId,
    model: input.model,
    sufficientVariantIds: [...new Set(input.sufficientVariantIds)],
    timestamp: new Date().toISOString(),
    reviewer: input.reviewer,
  };
}

function completionText(gen: RlhfGeneration): string {
  if (gen.svg) {
    return JSON.stringify({ svg: gen.svg });
  }
  return gen.error ? JSON.stringify({ error: gen.error }) : "";
}

function pairsFromSufficientRejected(
  chosenTexts: string[],
  rejectedTexts: string[]
): Array<{ chosen: string; rejected: string }> {
  const pairs: Array<{ chosen: string; rejected: string }> = [];
  for (const chosen of chosenTexts) {
    for (const rejected of rejectedTexts) {
      if (chosen && rejected && chosen !== rejected) {
        pairs.push({ chosen, rejected });
      }
    }
  }
  return pairs;
}

export function exportRlhfPreferences(input: {
  runId: string;
  votes: RlhfPreferenceVote[];
  generations: RlhfGeneration[];
}): RlhfPreferenceExport[] {
  const byKey = new Map<string, RlhfGeneration>();
  for (const gen of input.generations) {
    byKey.set(`${gen.caseId}:${gen.model}:${gen.variantId}`, gen);
  }

  const latest = mergeLatestPreferences(input.votes);
  const exports: RlhfPreferenceExport[] = [];

  for (const vote of latest.values()) {
    const variantIds = input.generations
      .filter((g) => g.caseId === vote.caseId && g.model === vote.model)
      .map((g) => g.variantId)
      .sort();

    if (variantIds.length === 0) continue;

    const sufficientSet = new Set(vote.sufficientVariantIds);
    const sufficientIds = variantIds.filter((id) => sufficientSet.has(id));
    const rejectedIds = variantIds.filter((id) => !sufficientSet.has(id));

    const promptGen =
      byKey.get(`${vote.caseId}:${vote.model}:${variantIds[0]}`) ??
      byKey.get(
        `${vote.caseId}:${vote.model}:${sufficientIds[0] ?? rejectedIds[0]}`
      );
    if (!promptGen) continue;

    const chosenTexts = sufficientIds
      .map((id) => byKey.get(`${vote.caseId}:${vote.model}:${id}`))
      .filter((g): g is RlhfGeneration => Boolean(g))
      .map(completionText)
      .filter(Boolean);

    const rejectedTexts = rejectedIds
      .map((id) => byKey.get(`${vote.caseId}:${vote.model}:${id}`))
      .filter((g): g is RlhfGeneration => Boolean(g))
      .map(completionText)
      .filter(Boolean);

    exports.push({
      runId: input.runId,
      caseId: vote.caseId,
      model: vote.model,
      prompt: promptGen.prompt,
      chosen: chosenTexts,
      rejected: rejectedTexts,
      pairs: pairsFromSufficientRejected(chosenTexts, rejectedTexts),
      metadata: {
        sufficientVariantIds: sufficientIds,
        rejectedVariantIds: rejectedIds,
        reviewer: vote.reviewer,
        timestamp: vote.timestamp,
      },
    });
  }

  return exports;
}

export function countCompletedPreferences(
  votes: RlhfPreferenceVote[],
  caseModels: Array<{ caseId: string; model: string }>
): number {
  const latest = mergeLatestPreferences(votes);
  return caseModels.filter(({ caseId, model }) =>
    latest.has(preferenceKey(caseId, model))
  ).length;
}
