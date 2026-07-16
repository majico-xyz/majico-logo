import { resolveLlmRoute } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";
import { parseJsonFromLLM } from "@majico-xyz/llm";
import { sanitizeLogoSvg } from "./sanitize.js";
import type { BrandContext, LogoReferenceRow } from "./generate.js";
import {
  buildGenerateLogoPrompt,
  buildRefineLogoPrompt,
} from "./build-logo-prompt.js";

const MAX_SVG_BYTES = 50 * 1024;
const SVG_TAG_RE = /<svg[\s\S]*?<\/svg>/i;

export type LogoLlmGenResult = {
  svg: string | null;
  error?: string;
  provider?: "ollama" | "openai";
};

function extractSvgFromLlmText(raw: string): string | null {
  const parsed = parseJsonFromLLM<{ svg?: string }>(raw);
  const fromJson = typeof parsed?.svg === "string" ? parsed.svg.trim() : "";
  if (fromJson.startsWith("<svg")) return fromJson;

  const match = raw.match(SVG_TAG_RE);
  return match?.[0]?.trim() ?? null;
}

function finalizeSvg(rawSvg: string): string | null {
  let svg = rawSvg.trim();
  if (!svg.startsWith("<svg")) return null;
  svg = sanitizeLogoSvg(svg);
  if (!svg) return null;
  if (new TextEncoder().encode(svg).length > MAX_SVG_BYTES) return null;
  return svg;
}

async function runLogoLlmPrompt(
  operation: "generate_logo_svg" | "refine_logo_svg",
  prompt: string
): Promise<LogoLlmGenResult> {
  const route = resolveLlmRoute({ operation });
  if (!route) {
    return {
      svg: null,
      error:
        "No LLM provider (set OPENAI_API_KEY or LLM_PROVIDER=auto with Ollama).",
    };
  }

  try {
    const { content } = await runLoggedChatCompletion({
      client: route.client,
      operation,
      request: {
        model: route.model,
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: operation === "refine_logo_svg" ? 0.35 : 0.4,
      },
    });

    if (!content) {
      return { svg: null, error: "LLM returned empty content." };
    }

    const rawSvg = extractSvgFromLlmText(content);
    if (!rawSvg) {
      return {
        svg: null,
        error: "LLM response did not include a valid SVG.",
      };
    }

    const svg = finalizeSvg(rawSvg);
    if (!svg) {
      return {
        svg: null,
        error: "Generated SVG failed sanitization or size limits.",
      };
    }

    const provider = route.provider === "ollama" ? "ollama" : "openai";

    return { svg, provider };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[LogoLLM] ${operation} failed:`, message);
    return { svg: null, error: message };
  }
}

export async function generateLogoSvgWithLlm(
  brandContext: BrandContext,
  references: LogoReferenceRow[],
  variationIndex?: number
): Promise<LogoLlmGenResult> {
  const prompt = buildGenerateLogoPrompt(
    brandContext,
    references,
    variationIndex
  );
  if (!prompt) {
    return { svg: null, error: "Logo prompt template missing." };
  }
  return runLogoLlmPrompt("generate_logo_svg", prompt);
}

export async function refineLogoSvgWithLlm(
  originalSvg: string,
  userPrompt: string,
  brandContext: BrandContext
): Promise<LogoLlmGenResult> {
  const prompt = buildRefineLogoPrompt(originalSvg, userPrompt, brandContext);
  if (!prompt) {
    return { svg: null, error: "Logo refine prompt template missing." };
  }
  return runLogoLlmPrompt("refine_logo_svg", prompt);
}
