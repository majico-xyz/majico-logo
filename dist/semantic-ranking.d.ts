import type { SupabaseClient } from "@supabase/supabase-js";
export interface LogoReferenceCandidate {
    id: string;
    name: string;
    description: string;
    archetypes: string[];
    source: string;
    svg: string;
    embedding?: number[] | null;
}
export interface LogoBrandProfile {
    primaryArchetype: string | null;
    secondaryArchetype: string | null;
    brandTones: string[];
    nicheIntent: string | null;
    brandStory: string | null;
}
/**
 * Build a single brand text blob for logo style matching, mirroring typography ranking.
 */
export declare function buildLogoBrandText(profile: LogoBrandProfile): string;
/**
 * Fetch logo reference candidates for the given archetypes and rank them
 * by cosine similarity between logo embedding and a brand embedding.
 *
 * Falls back to archetype-only filtering when embeddings or OpenAI are not available.
 */
export declare function getRankedLogoReferencesForBrand(supabase: SupabaseClient, profile: LogoBrandProfile, limit?: number): Promise<LogoReferenceCandidate[]>;
