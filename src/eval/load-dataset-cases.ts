import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { buildGenerateLogoPrompt } from "../build-logo-prompt.js";
import type { BrandContext } from "../generate.js";
import type { EvalCase } from "./types.js";
import type { RlhfCase, RlhfCaseSource } from "./rlhf-types.js";

function parseField(content: string, label: string): string {
  const re = new RegExp(`-\\s*${label}:\\s*(.+?)(?:\\n|$)`, "i");
  return content.match(re)?.[1]?.trim() ?? "";
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let s = seed >>> 0;
  for (let i = out.length - 1; i > 0; i -= 1) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function parseJsonlCases(
  filePath: string,
  source: RlhfCaseSource,
  idPrefix: string
): RlhfCase[] {
  if (!fs.existsSync(filePath)) return [];
  const lines = fs.readFileSync(filePath, "utf-8").split("\n").filter(Boolean);
  const cases: RlhfCase[] = [];

  for (const line of lines) {
    try {
      const row = JSON.parse(line) as {
        messages?: { role: string; content: string }[];
      };
      const user =
        row.messages?.find((m) => m.role === "user")?.content?.trim() ?? "";
      if (!user) continue;

      const productName = parseField(user, "Product name") || "Brand";
      const brandStory = parseField(user, "Brand story");
      const positioning = parseField(user, "Positioning");
      const primaryArchetype =
        parseField(user, "Primary archetype") || "everyman";
      const secondaryRaw = parseField(user, "Secondary archetype");
      const secondaryArchetype = secondaryRaw || null;
      const id = `${idPrefix}-${createHash("md5").update(user).digest("hex").slice(0, 8)}`;

      cases.push({
        id,
        source,
        productName,
        brandStory,
        positioning,
        primaryArchetype,
        secondaryArchetype,
        userPrompt: user,
      });
    } catch {
      continue;
    }
  }
  return cases;
}

export function dedupeCasesByPrompt(cases: RlhfCase[]): RlhfCase[] {
  const seen = new Set<string>();
  const out: RlhfCase[] = [];
  for (const c of cases) {
    const key = createHash("md5").update(c.userPrompt).digest("hex");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}

export function sampleRlhfCases(input: {
  dataDir: string;
  brandCount: number;
  seed: number;
  preferEval?: boolean;
}): RlhfCase[] {
  const evalPath = path.join(input.dataDir, "eval.jsonl");
  const trainPath = path.join(input.dataDir, "train.jsonl");

  const evalCases = dedupeCasesByPrompt(
    parseJsonlCases(evalPath, "eval-holdout", "holdout")
  );
  const trainCases = dedupeCasesByPrompt(
    parseJsonlCases(trainPath, "train-sample", "train")
  );

  const pool =
    input.preferEval !== false && evalCases.length >= input.brandCount
      ? evalCases
      : evalCases.length > 0
        ? [
            ...evalCases,
            ...trainCases.filter(
              (t) => !evalCases.some((e) => e.userPrompt === t.userPrompt)
            ),
          ]
        : trainCases;

  const shuffled = seededShuffle(pool, input.seed);
  return shuffled.slice(0, input.brandCount);
}

export function buildVariantPrompt(
  caseInfo: EvalCase,
  variantIndex: number
): string {
  const brandContext: BrandContext = {
    productName: caseInfo.productName,
    brandStory: caseInfo.brandStory,
    positioning: caseInfo.positioning,
    primaryArchetype: caseInfo.primaryArchetype,
    secondaryArchetype: caseInfo.secondaryArchetype,
  };
  return (
    buildGenerateLogoPrompt(brandContext, [], variantIndex) ||
    caseInfo.userPrompt
  );
}

export function variantId(index: number): string {
  return `v${index}`;
}

/** Default temperature ladder for 10 variants (matches prod base 0.4). */
export const RLHF_VARIANT_TEMPERATURES = [
  0.35, 0.375, 0.4, 0.425, 0.45, 0.475, 0.5, 0.525, 0.55, 0.575,
] as const;

export function temperatureForVariant(index: number): number {
  return (
    RLHF_VARIANT_TEMPERATURES[index % RLHF_VARIANT_TEMPERATURES.length] ?? 0.4
  );
}
