import type { BrandContext, LogoReferenceRow } from "./generate.js";
export declare function buildGenerateLogoPrompt(brandContext: BrandContext, references: LogoReferenceRow[], variationIndex?: number): string;
export declare function buildRefineLogoPrompt(originalSvg: string, userPrompt: string, brandContext: BrandContext): string;
