/**
 * Deterministic logo template selection by brand profile.
 * Scores templates by primary/secondary archetype match, then shuffles with seed.
 */
import type { ArchetypeId } from "@majico-xyz/data";
/** Score template for profile: primary match = 2, secondary = 1 * balance factor. */
export declare function scoreTemplate(templateId: string, primary: ArchetypeId, secondary: ArchetypeId | null, balance: number): number;
export interface ProfileInput {
    primaryArchetype: string | null;
    secondaryArchetype: string | null;
    archetypeBalance: number;
}
/**
 * Returns template IDs for this project profile and seed (e.g. logo_rerolls_used).
 * Deterministic: same profile + seed => same set.
 * Excluded IDs (e.g. already exported) are not included.
 */
export declare function getTemplateIdsForProfile(profile: ProfileInput, seed: number, count?: number, excludedTemplateIds?: string[]): string[];
export declare function getTemplatesForProfile(profile: ProfileInput, seed: number, count?: number, excludedTemplateIds?: string[]): Array<{
    id: string;
    name: string;
    svg: string;
}>;
