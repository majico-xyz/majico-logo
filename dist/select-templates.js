/**
 * Deterministic logo template selection by brand profile.
 * Scores templates by primary/secondary archetype match, then shuffles with seed.
 */
import { LOGO_TEMPLATES, getTemplateById } from "@majico-xyz/data";
const DEFAULT_COUNT = 20;
/** Seeded shuffle (deterministic). */
function seededShuffle(arr, seed) {
    const out = [...arr];
    let s = seed;
    for (let i = out.length - 1; i > 0; i--) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        const j = s % (i + 1);
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}
/** Score template for profile: primary match = 2, secondary = 1 * balance factor. */
export function scoreTemplate(templateId, primary, secondary, balance) {
    const t = getTemplateById(templateId);
    if (!t)
        return 0;
    let s = 0;
    if (t.archetypes.includes(primary))
        s += 2;
    if (secondary && t.archetypes.includes(secondary))
        s += 1 * (1 - balance);
    return s;
}
/**
 * Returns template IDs for this project profile and seed (e.g. logo_rerolls_used).
 * Deterministic: same profile + seed => same set.
 * Excluded IDs (e.g. already exported) are not included.
 */
export function getTemplateIdsForProfile(profile, seed, count = DEFAULT_COUNT, excludedTemplateIds = []) {
    const primary = (profile.primaryArchetype || "everyman");
    const secondary = (profile.secondaryArchetype || null);
    const balance = typeof profile.archetypeBalance === "number"
        ? profile.archetypeBalance
        : 0.5;
    const excluded = new Set(excludedTemplateIds);
    const scored = LOGO_TEMPLATES.filter((t) => !excluded.has(t.id)).map((t) => ({
        id: t.id,
        score: scoreTemplate(t.id, primary, secondary, balance),
    }));
    scored.sort((a, b) => b.score - a.score);
    const ids = scored.map((x) => x.id);
    return seededShuffle(ids, seed).slice(0, count);
}
export function getTemplatesForProfile(profile, seed, count = DEFAULT_COUNT, excludedTemplateIds = []) {
    const ids = getTemplateIdsForProfile(profile, seed, count, excludedTemplateIds);
    return ids
        .map((id) => {
        const t = getTemplateById(id);
        return t
            ? { id: t.id, name: t.name, svg: t.svg }
            : { id, name: id, svg: "" };
    })
        .filter((x) => x.svg);
}
