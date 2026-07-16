import type { BrandContext, LogoReferenceRow } from "./generate.js";
export type LogoLlmGenResult = {
    svg: string | null;
    error?: string;
    provider?: "ollama" | "openai";
};
export declare function generateLogoSvgWithLlm(brandContext: BrandContext, references: LogoReferenceRow[], variationIndex?: number): Promise<LogoLlmGenResult>;
export declare function refineLogoSvgWithLlm(originalSvg: string, userPrompt: string, brandContext: BrandContext): Promise<LogoLlmGenResult>;
