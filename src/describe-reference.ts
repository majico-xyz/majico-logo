/**
 * LLM-backed extraction of archetype IDs and description for a logo reference (for seeding logo_references).
 * Two-step pipeline: (1) description = shape/style + adjectives and properties; (2) archetypes from that description.
 */

import OpenAI from "openai";
import { ARCHETYPES } from "@majico-xyz/data";
import type { ArchetypeId } from "@majico-xyz/data";
import { recordUsage, logOpenAIError } from "@majico-xyz/llm";
import { LLM_MODEL } from "@majico-xyz/llm";
import { loadPrompt } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";

const MODEL = LLM_MODEL;
const PROMPT_DESCRIPTION = "describe-logo-style";
const PROMPT_ARCHETYPES = "suggest-logo-archetypes-from-description";

const VALID_ARCHETYPE_IDS = new Set<string>(ARCHETYPES.map((a) => a.id));

export interface DescribeLogoResult {
  archetype_ids: ArchetypeId[];
  description: string;
}

/**
 * Build a short structure-only summary of SVG for the LLM (element types and rough shape, no coordinates).
 */
function svgToSummary(svg: string): string {
  if (!svg || typeof svg !== "string") return "(empty)";
  const stripComments = svg.replace(/<!--[\s\S]*?-->/g, "");
  const tagNames: string[] = [];
  const tagRe = /<\s*(\w+)/g;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(stripComments)) !== null) {
    const name = m[1].toLowerCase();
    if (
      [
        "svg",
        "g",
        "path",
        "circle",
        "ellipse",
        "rect",
        "line",
        "polyline",
        "polygon",
        "defs",
        "use",
      ].includes(name)
    ) {
      tagNames.push(name);
    }
  }
  const pathMatch = stripComments.match(
    /<path[^>]*\bd\s*=\s*["']([^"']*)["']/i
  );
  const pathSummary = pathMatch ? ` path(d length ${pathMatch[1].length})` : "";
  const circleCount = (stripComments.match(/<circle/gi) || []).length;
  const circleSummary = circleCount ? ` ${circleCount} circle(s)` : "";
  return tagNames.join(", ") + pathSummary + circleSummary || "(no structure)";
}

/**
 * Call LLM to get description only (shape/style + adjectives and properties). No archetype names.
 */
async function fetchDescription(
  client: OpenAI,
  name: string,
  svgSummary: string
): Promise<string | null> {
  const content = loadPrompt(PROMPT_DESCRIPTION)
    .replace(/\{\{name\}\}/g, name)
    .replace(/\{\{svgSummary\}\}/g, svgSummary);
  if (!content) {
    console.warn("[describeLogoReference] Could not load description prompt");
    return null;
  }
  const completion = await runLoggedChatCompletion({
    client,
    operation: "describe_logo_style",
    request: {
      model: MODEL,
      messages: [{ role: "user", content }],
      response_format: { type: "json_object" },
      max_completion_tokens: 4000,
    },
  });
  recordUsage(
    completion.usage as
      | {
          prompt_tokens: number;
          completion_tokens: number;
          total_tokens?: number;
        }
      | undefined,
    "describe_logo_style",
    MODEL
  );
  const raw = completion.content?.trim();
  if (!raw) {
    console.warn("[describeLogoReference] Empty description response");
    return null;
  }
  let parsed: { description?: unknown };
  try {
    parsed = JSON.parse(raw) as { description?: unknown };
  } catch {
    console.warn("[describeLogoReference] Description parse error:", raw);
    return null;
  }
  const description =
    typeof parsed.description === "string" && parsed.description.trim()
      ? parsed.description.trim().slice(0, 500)
      : "";
  if (!description) {
    console.warn(
      "[describeLogoReference] Empty or missing description. Full response:",
      JSON.stringify(parsed)
    );
    return null;
  }
  return description;
}

/**
 * Call LLM to get 1-3 archetype IDs from the description. No duplicates.
 */
async function fetchArchetypeIds(
  client: OpenAI,
  description: string
): Promise<ArchetypeId[] | null> {
  const archetypeList = ARCHETYPES.map((a) => `${a.id} (${a.name})`).join(", ");
  const content = loadPrompt(PROMPT_ARCHETYPES)
    .replace(/\{\{description\}\}/g, description)
    .replace(/\{\{archetypeList\}\}/g, archetypeList);
  if (!content) {
    console.warn("[describeLogoReference] Could not load archetypes prompt");
    return null;
  }
  const completion = await runLoggedChatCompletion({
    client,
    operation: "describe_logo_archetypes",
    request: {
      model: MODEL,
      messages: [{ role: "user", content }],
      response_format: { type: "json_object" },
      max_completion_tokens: 4000,
    },
  });
  recordUsage(
    completion.usage as
      | {
          prompt_tokens: number;
          completion_tokens: number;
          total_tokens?: number;
        }
      | undefined,
    "describe_logo_archetypes",
    MODEL
  );
  const raw = completion.content?.trim();
  if (!raw) {
    console.warn("[describeLogoReference] Empty archetypes response");
    return null;
  }
  let parsed: { archetype_ids?: unknown };
  try {
    parsed = JSON.parse(raw) as { archetype_ids?: unknown };
  } catch {
    console.warn("[describeLogoReference] Archetypes parse error:", raw);
    return null;
  }
  const rawIds = Array.isArray(parsed.archetype_ids)
    ? (parsed.archetype_ids as string[])
    : [];
  const ids = [
    ...new Set(
      rawIds
        .map((id) => (typeof id === "string" ? id.toLowerCase().trim() : ""))
        .filter((id) => id && VALID_ARCHETYPE_IDS.has(id))
    ),
  ].slice(0, 3);
  if (ids.length === 0) {
    console.warn(
      "[describeLogoReference] No valid archetype_ids. Full response:",
      JSON.stringify(parsed)
    );
    return null;
  }
  return ids as ArchetypeId[];
}

/**
 * Two-step LLM: (1) description (shape/style + adjectives and properties), (2) 1-3 archetype IDs from that description.
 *
 * @param svg - Logo SVG markup
 * @param name - Logo or brand name (for context only; not included in description)
 * @returns Archetype IDs and description, or null if API key missing or LLM fails
 */
export async function describeLogoReference(
  svg: string,
  name: string
): Promise<DescribeLogoResult | null> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    console.warn("[describeLogoReference] OPENAI_API_KEY not set");
    return null;
  }

  try {
    const client = new OpenAI({ apiKey: key });
    const svgSummary = svgToSummary(svg);

    const description = await fetchDescription(client, name, svgSummary);
    if (!description) return null;

    const archetype_ids = await fetchArchetypeIds(client, description);
    if (!archetype_ids) return null;

    return { archetype_ids, description };
  } catch (err) {
    logOpenAIError(err, "describeLogoReference");
    return null;
  }
}
