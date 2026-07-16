export function isLegacySufficiencyVote(vote) {
    return ("type" in vote &&
        vote.type === "sufficiency" &&
        typeof vote.sufficient === "boolean");
}
export function isSufficiencyVote(vote) {
    if ("pick" in vote)
        return false;
    if (isLegacySufficiencyVote(vote))
        return true;
    return (typeof vote.sufficient === "boolean" &&
        typeof vote.model === "string" &&
        typeof vote.caseId === "string");
}
export function normalizeSufficiencyVote(vote, runId) {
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
export function isPairwiseVote(vote) {
    return "pick" in vote;
}
export function parseHumanVoteLines(raw) {
    return raw
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line));
}
export function parseSufficiencyLines(raw, runId) {
    return raw
        .split("\n")
        .filter(Boolean)
        .map((line) => {
        const parsed = JSON.parse(line);
        return normalizeSufficiencyVote(parsed, runId);
    });
}
export function sufficiencyVotes(lines) {
    return lines
        .filter(isSufficiencyVote)
        .map((v) => normalizeSufficiencyVote(v, isLegacySufficiencyVote(v) ? "" : (v.runId ?? "")));
}
export function pairwiseVotes(lines) {
    return lines.filter(isPairwiseVote);
}
export function sufficiencyKey(caseId, model) {
    return `${caseId}:${model}`;
}
export function mergeLatestSufficiencyVotes(votes) {
    const map = new Map();
    for (const vote of votes) {
        map.set(sufficiencyKey(vote.caseId, vote.model), vote);
    }
    return map;
}
export function ratedSufficiencyKeys(votes) {
    return new Set(mergeLatestSufficiencyVotes(votes).keys());
}
export function isCaseFullyRated(caseId, models, votes) {
    const rated = ratedSufficiencyKeys([...mergeLatestSufficiencyVotes(votes).values()].filter((v) => v.caseId === caseId));
    return models.every((model) => rated.has(sufficiencyKey(caseId, model)));
}
export function countFullyRatedCases(caseModels, votes) {
    return caseModels.filter(({ caseId, models }) => isCaseFullyRated(caseId, models, votes)).length;
}
export function computeSufficiencyStats(votes, models, totalCases) {
    const latest = [...mergeLatestSufficiencyVotes(votes).values()];
    const byModel = {};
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
    const caseModels = new Map();
    for (const vote of latest) {
        caseModels.set(vote.caseId, caseModels.get(vote.caseId) ?? new Set());
        caseModels.get(vote.caseId).add(vote.model);
    }
    let casesFullyRated = 0;
    for (const [caseId, ratedModels] of caseModels) {
        if (models.every((m) => ratedModels.has(m)))
            casesFullyRated += 1;
    }
    return {
        byModel,
        totalCases,
        totalRatings: latest.length,
        casesFullyRated,
    };
}
export function computePairwiseHumanStats(votes) {
    const wins = {};
    let ties = 0;
    for (const v of votes) {
        if (v.pick === "tie")
            ties += 1;
        else if (v.pickedModel) {
            wins[v.pickedModel] = (wins[v.pickedModel] ?? 0) + 1;
        }
    }
    const decided = votes.length - ties;
    const winRate = {};
    for (const [model, count] of Object.entries(wins)) {
        winRate[model] =
            decided === 0 ? 0 : Math.round((count / decided) * 1000) / 10;
    }
    return { wins, ties, decided, winRate, total: votes.length };
}
export function createSufficiencyVote(input) {
    return {
        runId: input.runId,
        caseId: input.caseId,
        model: input.model,
        sufficient: input.sufficient,
        timestamp: new Date().toISOString(),
        reviewer: input.reviewer,
    };
}
