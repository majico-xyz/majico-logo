/**
 * Generate a unique logo SVG from brand context and reference logos (from logo_references).
 * Reference set is internal only—never shown in UI. See docs/logo-reference-dataset.md.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { generateSvgWithQuiver } from "@majico-xyz/quiver";
import { getDefaultLogoQuiverModel } from "@majico-xyz/quiver";
import { sanitizeLogoSvg } from "./sanitize.js";
import {
  buildLogoBrandText,
  getRankedLogoReferencesForBrand,
  type LogoBrandProfile,
} from "./semantic-ranking.js";
import {
  buildGenerateLogoPrompt,
  buildRefineLogoPrompt,
} from "./build-logo-prompt.js";
import { generateLogoSvgWithLlm, refineLogoSvgWithLlm } from "./generate-llm.js";
import { getLogoGenUnavailableReason, resolveLogoGenBackend } from "./provider.js";

const MODEL = getDefaultLogoQuiverModel();
const MAX_SVG_BYTES = 50 * 1024;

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
export async function getReferencesForArchetypes(
  supabase: SupabaseClient,
  profile: LogoBrandProfile,
  limit: number = 10
): Promise<LogoReferenceRow[]> {
  const ranked = await getRankedLogoReferencesForBrand(
    supabase,
    profile,
    limit
  );

  return ranked.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    archetypes: c.archetypes,
    svg: c.svg,
  }));
}

function finalizeQuiverSvg(rawSvg: string): string | null {
  let svg = rawSvg.trim();
  if (!svg.startsWith("<svg")) return null;

  svg = sanitizeLogoSvg(svg);
  if (!svg) return null;

  const bytes = new TextEncoder().encode(svg).length;
  if (bytes > MAX_SVG_BYTES) return null;

  return svg;
}

async function generateLogoSvgWithQuiver(
  brandContext: BrandContext,
  references: LogoReferenceRow[],
  variationIndex?: number
): Promise<LogoSvgGenResult> {
  const content = buildGenerateLogoPrompt(
    brandContext,
    references,
    variationIndex
  );
  if (!content) {
    return {
      svg: null,
      error: "Logo prompt template missing.",
      backend: "quiver",
    };
  }

  try {
    const response = await generateSvgWithQuiver({
      model: MODEL,
      prompt: content,
      n: 1,
      temperature: 0.4,
      topP: 0.95,
      maxOutputTokens: 4096,
    });
    const svg = finalizeQuiverSvg((response.svgs[0] ?? "").trim());
    if (!svg) {
      return {
        svg: null,
        error: "Quiver returned an invalid SVG.",
        backend: "quiver",
      };
    }
    return { svg, backend: "quiver" };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[Quiver] generate_logo_svg failed:", message);
    return { svg: null, error: message, backend: "quiver" };
  }
}

async function refineLogoSvgWithQuiver(
  originalSvg: string,
  userPrompt: string,
  brandContext: BrandContext
): Promise<LogoSvgGenResult> {
  const content = buildRefineLogoPrompt(originalSvg, userPrompt, brandContext);
  if (!content) {
    return {
      svg: null,
      error: "Logo refine prompt template missing.",
      backend: "quiver",
    };
  }

  try {
    const response = await generateSvgWithQuiver({
      model: MODEL,
      prompt: content,
      n: 1,
      temperature: 0.35,
      topP: 0.95,
      maxOutputTokens: 4096,
    });
    const svg = finalizeQuiverSvg((response.svgs[0] ?? "").trim());
    if (!svg) {
      return {
        svg: null,
        error: "Quiver returned an invalid refined SVG.",
        backend: "quiver",
      };
    }
    return { svg, backend: "quiver" };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[Quiver] refine_logo_svg failed:", message);
    return { svg: null, error: message, backend: "quiver" };
  }
}

/**
 * Generate a single logo SVG from brand context and reference logos.
 * Routes to Ollama/OpenAI LLM when selected, otherwise Quiver.
 */
export async function generateLogoSvgDetailed(
  brandContext: BrandContext,
  references: LogoReferenceRow[],
  variationIndex?: number
): Promise<LogoSvgGenResult> {
  const backend = resolveLogoGenBackend();
  if (!backend) {
    return {
      svg: null,
      error: getLogoGenUnavailableReason(),
      backend: null,
    };
  }

  if (backend === "llm") {
    const result = await generateLogoSvgWithLlm(
      brandContext,
      references,
      variationIndex
    );
    return { ...result, backend: "llm" };
  }

  return generateLogoSvgWithQuiver(brandContext, references, variationIndex);
}

/**
 * Generate a single logo SVG from brand context and reference logos. Returns sanitized SVG or null.
 */
export async function generateLogoSvg(
  brandContext: BrandContext,
  references: LogoReferenceRow[],
  variationIndex?: number
): Promise<string | null> {
  const result = await generateLogoSvgDetailed(
    brandContext,
    references,
    variationIndex
  );
  return result.svg;
}

/**
 * Refine a single logo SVG using optional user prompt. Returns sanitized refined SVG or null.
 */
export async function refineLogoSvgDetailed(
  originalSvg: string,
  userPrompt: string,
  brandContext: BrandContext
): Promise<LogoSvgGenResult> {
  const backend = resolveLogoGenBackend();
  if (!backend) {
    return {
      svg: null,
      error: getLogoGenUnavailableReason(),
      backend: null,
    };
  }

  if (backend === "llm") {
    const result = await refineLogoSvgWithLlm(
      originalSvg,
      userPrompt,
      brandContext
    );
    return { ...result, backend: "llm" };
  }

  return refineLogoSvgWithQuiver(originalSvg, userPrompt, brandContext);
}

/**
 * Refine a single logo SVG using optional user prompt. Returns sanitized refined SVG or null.
 */
export async function refineLogoSvg(
  originalSvg: string,
  userPrompt: string,
  brandContext: BrandContext
): Promise<string | null> {
  const result = await refineLogoSvgDetailed(
    originalSvg,
    userPrompt,
    brandContext
  );
  return result.svg;
}
