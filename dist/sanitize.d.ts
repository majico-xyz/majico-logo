/**
 * Sanitize SVG markup for safe storage and display: strip scripts, event handlers, and external refs.
 * Works in Node and browser without DOM dependency.
 *
 * @param svg - Raw SVG string
 * @returns Sanitized SVG string
 */
export declare function sanitizeLogoSvg(svg: string): string;
