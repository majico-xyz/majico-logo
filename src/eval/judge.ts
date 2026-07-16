import { loadPrompt } from "@majico-xyz/llm";
import { parseJsonFromLLM } from "@majico-xyz/llm";
import { createOpenAIClient } from "@majico-xyz/llm";
import { createOllamaNativeChatCompletion } from "@majico-xyz/llm";
import type { EvalCase, JudgeRubricScore, PairwiseJudgeResult } from "./types.js";
import { summarizeSvgForJudge } from "./svg-summary.js";

const MAX_SVG_SNIPPET = 4000;

function fillTemplate(template: string, vars: Record<string, string>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replace(new RegExp(`\\{\\{${key}\\}\\}`, "g"), value);
  }
  return out;
}

function clampScore(n: unknown): number {
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return 1;
  return Math.max(1, Math.min(5, Math.round(v)));
}

function parseRubric(raw: string): JudgeRubricScore | null {
  const parsed = parseJsonFromLLM<Record<string, unknown>>(raw);
  if (!parsed) return null;
  return {
    brand_fit: clampScore(parsed.brand_fit),
    simplicity: clampScore(parsed.simplicity),
    archetype_alignment: clampScore(parsed.archetype_alignment),
    technical_svg_quality: clampScore(parsed.technical_svg_quality),
    overall: clampScore(parsed.overall),
    rationale: String(parsed.rationale ?? "").slice(0, 500),
  };
}

async function chatJson(
  judgeModel: string,
  prompt: string,
  useCloud: boolean
): Promise<string> {
  if (useCloud) {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey || apiKey === "ollama") {
      throw new Error("OPENAI_API_KEY required for cloud oracle");
    }
    const client = createOpenAIClient(apiKey);
    const res = await client.chat.completions.create({
      model: judgeModel,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.2,
    });
    return res.choices?.[0]?.message?.content?.trim() ?? "";
  }

  const client = createOpenAIClient(
    process.env.OPENAI_API_KEY?.trim() || "ollama"
  );
  const res = await createOllamaNativeChatCompletion(
    {
      model: judgeModel,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.2,
    },
    { baseUrl: client.baseURL }
  );
  return res.choices?.[0]?.message?.content?.trim() ?? "";
}

export async function judgeLogoPointwise(
  judgeModel: string,
  caseInfo: EvalCase,
  svg: string,
  options?: { useCloud?: boolean }
): Promise<JudgeRubricScore | null> {
  const template = loadPrompt("judge-logo-pointwise.txt");
  const prompt = fillTemplate(template, {
    productName: caseInfo.productName,
    brandStory: caseInfo.brandStory.slice(0, 400),
    positioning: caseInfo.positioning.slice(0, 200),
    primaryArchetype: caseInfo.primaryArchetype,
    secondaryArchetype: caseInfo.secondaryArchetype ?? "—",
    svgSummary: summarizeSvgForJudge(svg),
    svgSnippet: svg.slice(0, MAX_SVG_SNIPPET),
  });

  try {
    const raw = await chatJson(judgeModel, prompt, Boolean(options?.useCloud));
    return parseRubric(raw);
  } catch {
    return null;
  }
}

export async function judgeLogoPairwise(
  judgeModel: string,
  caseInfo: EvalCase,
  svgA: string,
  svgB: string,
  options?: { useCloud?: boolean }
): Promise<Omit<
  PairwiseJudgeResult,
  "caseId" | "modelA" | "modelB" | "judgeModel"
> | null> {
  const template = loadPrompt("judge-logo-pairwise.txt");
  const prompt = fillTemplate(template, {
    productName: caseInfo.productName,
    brandStory: caseInfo.brandStory.slice(0, 400),
    positioning: caseInfo.positioning.slice(0, 200),
    primaryArchetype: caseInfo.primaryArchetype,
    secondaryArchetype: caseInfo.secondaryArchetype ?? "—",
    summaryA: summarizeSvgForJudge(svgA),
    summaryB: summarizeSvgForJudge(svgB),
    svgA: svgA.slice(0, MAX_SVG_SNIPPET),
    svgB: svgB.slice(0, MAX_SVG_SNIPPET),
  });

  try {
    const raw = await chatJson(judgeModel, prompt, Boolean(options?.useCloud));
    const parsed = parseJsonFromLLM<Record<string, unknown>>(raw);
    if (!parsed) return null;
    const winnerRaw = String(parsed.winner ?? "tie").toUpperCase();
    const winner =
      winnerRaw === "A" ? "A" : winnerRaw === "B" ? "B" : ("tie" as const);
    const confidence = Math.max(
      0,
      Math.min(1, Number(parsed.confidence ?? 0.5))
    );
    return {
      winner,
      confidence,
      rationale: String(parsed.rationale ?? "").slice(0, 500),
    };
  } catch {
    return null;
  }
}

export function rubricToPercent(score: JudgeRubricScore): number {
  return Math.round((score.overall / 5) * 1000) / 10;
}
