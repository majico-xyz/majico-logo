export type LogoGenBackend = "quiver" | "llm";
/** True when an LLM route is available for logo SVG operations. */
export declare function hasLogoLlmRoute(): boolean;
/**
 * Resolve logo SVG backend: Ollama/OpenAI LLM when selected, else Quiver when keyed.
 * Returns null when mock engine is active (worker uses deterministic mock SVGs).
 */
export declare function resolveLogoGenBackend(): LogoGenBackend | null;
/** Human-readable reason when logo generation cannot run. */
export declare function getLogoGenUnavailableReason(): string;
