import type { BrandContext, LogoReferenceRow } from "./generate.js";
import { loadPrompt } from "@majico-xyz/llm";

const GENERATE_PROMPT_FILE = "generate-logo-svg";
const REFINE_PROMPT_FILE = "refine-logo-svg";
const MAX_REFERENCE_SVG_CHARS = 20_000;
const MAX_ORIGINAL_SVG_CHARS_REFINE = 15_000;

/** Per-call style hints to increase variation across a batch; one is chosen at random. */
const VARIATION_HINTS = [
  "For this design, emphasize: line art and single-stroke or double-stroke outlines; minimal or no fill.",
  "For this design, emphasize: geometric outlines (e.g. circle, triangle, hexagon) with strokes only; avoid solid filled shapes.",
  "For this design, emphasize: a single continuous path or outline that forms the mark; clean and minimal.",
  "For this design, emphasize: linear or angular strokes; line-based symbol; no large filled areas.",
  "For this design, emphasize: negative space and outline shapes; let the stroke define the form rather than fill.",
];

function formatReferenceExamples(references: LogoReferenceRow[]): string {
  return references
    .slice(0, 5)
    .map((r, i) => {
      const svg =
        r.svg.length > MAX_REFERENCE_SVG_CHARS
          ? r.svg.slice(0, MAX_REFERENCE_SVG_CHARS) + "…"
          : r.svg;
      return `Example ${i + 1} — ${r.description}\nSVG: ${svg}`;
    })
    .join("\n\n");
}

export function buildGenerateLogoPrompt(
  brandContext: BrandContext,
  references: LogoReferenceRow[],
  variationIndex?: number
): string {
  const variationHint =
    typeof variationIndex === "number"
      ? (VARIATION_HINTS[variationIndex % VARIATION_HINTS.length] ?? "")
      : (VARIATION_HINTS[Math.floor(Math.random() * VARIATION_HINTS.length)] ??
        "");

  return loadPrompt(GENERATE_PROMPT_FILE)
    .replace(/\{\{productName\}\}/g, brandContext.productName ?? "Brand")
    .replace(
      /\{\{brandStory\}\}/g,
      (brandContext.brandStory ?? "").slice(0, 500)
    )
    .replace(
      /\{\{positioning\}\}/g,
      (brandContext.positioning ?? "").slice(0, 300)
    )
    .replace(
      /\{\{primaryArchetype\}\}/g,
      brandContext.primaryArchetype ?? "everyman"
    )
    .replace(
      /\{\{secondaryArchetype\}\}/g,
      brandContext.secondaryArchetype ?? ""
    )
    .replace(
      /\{\{referenceExamples\}\}/g,
      formatReferenceExamples(references) ||
        "Minimal geometric mark; simple shapes."
    )
    .replace(
      /\{\{variationHint\}\}/g,
      variationHint ? `\n${variationHint}\n` : ""
    );
}

export function buildRefineLogoPrompt(
  originalSvg: string,
  userPrompt: string,
  brandContext: BrandContext
): string {
  const originalTrimmed =
    originalSvg.length > MAX_ORIGINAL_SVG_CHARS_REFINE
      ? originalSvg.slice(0, MAX_ORIGINAL_SVG_CHARS_REFINE) + "…"
      : originalSvg;
  const promptText = (
    userPrompt ||
    "Suggest a clear improvement (e.g. simplify shapes, strengthen outlines, or balance the composition)."
  )
    .trim()
    .slice(0, 500);

  return loadPrompt(REFINE_PROMPT_FILE)
    .replace(/\{\{productName\}\}/g, brandContext.productName ?? "Brand")
    .replace(
      /\{\{brandStory\}\}/g,
      (brandContext.brandStory ?? "").slice(0, 500)
    )
    .replace(/\{\{originalSvg\}\}/g, originalTrimmed)
    .replace(/\{\{userPrompt\}\}/g, promptText);
}
