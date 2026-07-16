import type { EvalCase, HeuristicScore } from "./types.js";

const ARCHETYPE_KEYWORDS: Record<string, string[]> = {
  innocent: ["soft", "simple", "pure", "gentle", "round", "light"],
  everyman: ["balanced", "reliable", "approachable", "friendly", "stable"],
  hero: ["bold", "strong", "angular", "upward", "confident", "dynamic"],
  caregiver: ["warm", "caring", "cross", "heart", "protect", "nurture"],
  explorer: ["compass", "path", "adventure", "open", "direction"],
  rebel: ["sharp", "edge", "break", "disrupt", "angular"],
  lover: ["elegant", "curve", "grace", "beauty", "refined"],
  creator: ["spark", "craft", "build", "geometric", "invent"],
  jester: ["playful", "bubble", "fun", "light", "quirky"],
  sage: ["book", "wise", "calm", "structured", "clarity"],
  magician: ["star", "transform", "vision", "mystic", "spark"],
  ruler: ["crown", "shield", "authority", "order", "structure"],
};

function countSvgElements(svg: string): {
  pathCount: number;
  elementCount: number;
  pathDataLength: number;
} {
  const pathCount = (svg.match(/<path/gi) ?? []).length;
  const elementCount = (
    svg.match(/<(path|circle|ellipse|rect|line|polyline|polygon)\b/gi) ?? []
  ).length;
  const pathDataLength = [
    ...svg.matchAll(/\bd\s*=\s*["']([^"']*)["']/gi),
  ].reduce((sum, m) => sum + (m[1]?.length ?? 0), 0);
  return { pathCount, elementCount, pathDataLength };
}

function isMonochrome(svg: string): boolean {
  const hexColors = svg.match(/#[0-9a-f]{3,8}/gi) ?? [];
  const rgbColors = svg.match(/rgb\s*\(/gi) ?? [];
  if (hexColors.length > 0 || rgbColors.length > 0) return false;
  return /currentColor/i.test(svg);
}

function simplicityScore(pathCount: number, pathDataLength: number): number {
  const pathPenalty = Math.min(40, pathCount * 8);
  const lengthPenalty = Math.min(40, Math.floor(pathDataLength / 120));
  return Math.max(0, 100 - pathPenalty - lengthPenalty);
}

function brandKeywordFitScore(caseInfo: EvalCase, svg: string): number {
  const text = [
    caseInfo.productName,
    caseInfo.brandStory,
    caseInfo.positioning,
    caseInfo.primaryArchetype,
    caseInfo.secondaryArchetype ?? "",
    svg,
  ]
    .join(" ")
    .toLowerCase();

  const keywords = [
    ...(ARCHETYPE_KEYWORDS[caseInfo.primaryArchetype] ?? []),
    ...(caseInfo.secondaryArchetype
      ? (ARCHETYPE_KEYWORDS[caseInfo.secondaryArchetype] ?? [])
      : []),
    ...caseInfo.productName
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3),
  ];

  if (keywords.length === 0) return 50;
  const hits = keywords.filter((k) => text.includes(k)).length;
  return Math.min(100, Math.round((hits / keywords.length) * 100));
}

export function scoreLogoHeuristics(
  svg: string | null,
  caseInfo: EvalCase
): HeuristicScore | null {
  if (!svg?.trim()) return null;

  const { pathCount, elementCount, pathDataLength } = countSvgElements(svg);
  const monochrome = isMonochrome(svg);
  const simplicity = simplicityScore(pathCount, pathDataLength);
  const keywordFit = brandKeywordFitScore(caseInfo, svg);
  const overall = Math.round(
    simplicity * 0.45 + keywordFit * 0.35 + (monochrome ? 20 : 0)
  );

  return {
    pathCount,
    elementCount,
    pathDataLength,
    monochrome,
    simplicity,
    brandKeywordFit: keywordFit,
    overall: Math.min(100, overall),
  };
}
