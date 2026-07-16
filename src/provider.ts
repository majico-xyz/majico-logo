import { isMockAiEnabled } from "@majico-xyz/ai";
import { isOllamaBaseUrl } from "@majico-xyz/llm";
import { getLlmProviderMode, resolveLlmRoute } from "@majico-xyz/llm";

export type LogoGenBackend = "quiver" | "llm";

function hasQuiverKey(): boolean {
  return Boolean(
    process.env.QUIVER_AI_API_KEY?.trim() || process.env.QUIVER_API_KEY?.trim()
  );
}

/** True when an LLM route is available for logo SVG operations. */
export function hasLogoLlmRoute(): boolean {
  return resolveLlmRoute({ operation: "generate_logo_svg" }) !== null;
}

/**
 * Resolve logo SVG backend: Ollama/OpenAI LLM when selected, else Quiver when keyed.
 * Returns null when mock engine is active (worker uses deterministic mock SVGs).
 */
export function resolveLogoGenBackend(): LogoGenBackend | null {
  if (isMockAiEnabled()) return null;

  const route = resolveLlmRoute({ operation: "generate_logo_svg" });
  if (route?.provider === "ollama") return "llm";
  if (hasQuiverKey()) return "quiver";
  if (route?.provider === "openai") return "llm";
  return null;
}

/** Human-readable reason when logo generation cannot run. */
export function getLogoGenUnavailableReason(): string {
  const mode = getLlmProviderMode();
  if (mode === "ollama" || isOllamaBaseUrl()) {
    if (!hasLogoLlmRoute()) {
      return "Ollama unavailable — set OPENAI_BASE_URL (e.g. http://127.0.0.1:11434/v1) and ensure the model is running.";
    }
    return "Ollama logo generation failed — check worker logs and that the model responds to JSON SVG prompts.";
  }
  if (!hasQuiverKey() && !hasLogoLlmRoute()) {
    return "Logo generation needs QUIVER_AI_API_KEY or LLM_PROVIDER=ollama/auto with a reachable Ollama endpoint.";
  }
  return "Logo generation provider not configured.";
}
