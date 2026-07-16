export function isRlhfPreferenceVote(line) {
    return line.type === "rlhf-preference";
}
function normalizeVote(raw) {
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
    const legacy = raw;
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
export function parseRlhfPreferenceLines(raw) {
    return raw
        .split("\n")
        .filter(Boolean)
        .map((line) => normalizeVote(JSON.parse(line)));
}
export function preferenceKey(caseId, model) {
    return `${caseId}:${model}`;
}
export function mergeLatestPreferences(votes) {
    const map = new Map();
    for (const vote of votes) {
        map.set(preferenceKey(vote.caseId, vote.model), vote);
    }
    return map;
}
export function createRlhfPreferenceVote(input) {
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
function completionText(gen) {
    if (gen.svg) {
        return JSON.stringify({ svg: gen.svg });
    }
    return gen.error ? JSON.stringify({ error: gen.error }) : "";
}
function pairsFromSufficientRejected(chosenTexts, rejectedTexts) {
    const pairs = [];
    for (const chosen of chosenTexts) {
        for (const rejected of rejectedTexts) {
            if (chosen && rejected && chosen !== rejected) {
                pairs.push({ chosen, rejected });
            }
        }
    }
    return pairs;
}
export function exportRlhfPreferences(input) {
    const byKey = new Map();
    for (const gen of input.generations) {
        byKey.set(`${gen.caseId}:${gen.model}:${gen.variantId}`, gen);
    }
    const latest = mergeLatestPreferences(input.votes);
    const exports = [];
    for (const vote of latest.values()) {
        const variantIds = input.generations
            .filter((g) => g.caseId === vote.caseId && g.model === vote.model)
            .map((g) => g.variantId)
            .sort();
        if (variantIds.length === 0)
            continue;
        const sufficientSet = new Set(vote.sufficientVariantIds);
        const sufficientIds = variantIds.filter((id) => sufficientSet.has(id));
        const rejectedIds = variantIds.filter((id) => !sufficientSet.has(id));
        const promptGen = byKey.get(`${vote.caseId}:${vote.model}:${variantIds[0]}`) ??
            byKey.get(`${vote.caseId}:${vote.model}:${sufficientIds[0] ?? rejectedIds[0]}`);
        if (!promptGen)
            continue;
        const chosenTexts = sufficientIds
            .map((id) => byKey.get(`${vote.caseId}:${vote.model}:${id}`))
            .filter((g) => Boolean(g))
            .map(completionText)
            .filter(Boolean);
        const rejectedTexts = rejectedIds
            .map((id) => byKey.get(`${vote.caseId}:${vote.model}:${id}`))
            .filter((g) => Boolean(g))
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
export function countCompletedPreferences(votes, caseModels) {
    const latest = mergeLatestPreferences(votes);
    return caseModels.filter(({ caseId, model }) => latest.has(preferenceKey(caseId, model))).length;
}
