/**
 * LLM-backed extraction of archetype IDs and description for a logo reference (for seeding logo_references).
 * Two-step pipeline: (1) description = shape/style + adjectives and properties; (2) archetypes from that description.
 */
import type { ArchetypeId } from "@majico-xyz/data";
export interface DescribeLogoResult {
    archetype_ids: ArchetypeId[];
    description: string;
}
/**
 * Two-step LLM: (1) description (shape/style + adjectives and properties), (2) 1-3 archetype IDs from that description.
 *
 * @param svg - Logo SVG markup
 * @param name - Logo or brand name (for context only; not included in description)
 * @returns Archetype IDs and description, or null if API key missing or LLM fails
 */
export declare function describeLogoReference(svg: string, name: string): Promise<DescribeLogoResult | null>;
