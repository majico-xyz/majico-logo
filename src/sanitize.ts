/**
 * Sanitize SVG markup for safe storage and display: strip scripts, event handlers, and external refs.
 * Works in Node and browser without DOM dependency.
 *
 * @param svg - Raw SVG string
 * @returns Sanitized SVG string
 */
export function sanitizeLogoSvg(svg: string): string {
  if (typeof svg !== "string" || !svg.trim()) return "";

  let out = svg;

  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  out = out.replace(/\s+on\w+\s*=\s*["'][^"']*["']/gi, "");
  // Allow inline raster logos (data URLs); strip http(s) and other external refs.
  out = out.replace(
    /\b(?:xlink:)?href\s*=\s*["'](?!\s*#)(?!data:image\/)[^"']*["']/gi,
    'href="#"'
  );
  out = out.replace(/<(\w+)[^>]*\bjavascript:/gi, "<$1 ");

  return out.trim();
}
