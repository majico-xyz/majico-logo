/**
 * Generate a unique logo SVG from brand context and reference logos (from logo_references).
 * Reference set is internal only—never shown in UI. See docs/logo-reference-dataset.md.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { type LogoBrandProfile } from "./semantic-ranking.js";
export interface LogoReferenceRow {
    id: string;
    name: string;
    description: string;
    archetypes: string[];
    svg: string;
}
export interface BrandContext {
    productName: string;
    brandStory: string | null;
    positioning: string | null;
    primaryArchetype: string | null;
    secondaryArchetype: string | null;
}
export type LogoSvgGenResult = {
    svg: string | null;
    error?: string;
    backend?: "quiver" | "llm" | null;
};
/**
 * Load reference logos from logo_references ranked by archetype + brand embedding match.
 */
export declare function getReferencesForArchetypes(supabase: SupabaseClient, profile: LogoBrandProfile, limit?: number): Promise<LogoReferenceRow[]>;
/**
 * Generate a single logo SVG from brand context and reference logos.
 * Routes to Ollama/OpenAI LLM when selected, otherwise Quiver.
 */
export declare function generateLogoSvgDetailed(brandContext: BrandContext, references: LogoReferenceRow[], variationIndex?: number): Promise<LogoSvgGenResult>;
/**
 * Generate a single logo SVG from brand context and reference logos. Returns sanitized SVG or null.
 */
export declare function generateLogoSvg(brandContext: BrandContext, references: LogoReferenceRow[], variationIndex?: number): Promise<string | null>;
/**
 * Refine a single logo SVG using optional user prompt. Returns sanitized refined SVG or null.
 */
export declare function refineLogoSvgDetailed(originalSvg: string, userPrompt: string, brandContext: BrandContext): Promise<LogoSvgGenResult>;
/**
 * Refine a single logo SVG using optional user prompt. Returns sanitized refined SVG or null.
 */
export declare function refineLogoSvg(originalSvg: string, userPrompt: string, brandContext: BrandContext): Promise<string | null>;
