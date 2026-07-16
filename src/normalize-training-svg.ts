import { sanitizeLogoSvg } from "./sanitize.js";

const TARGET_VIEWBOX = 48;

/** Match production logo output: viewBox 0 0 48 48, currentColor, minimal attrs. */
export function normalizeLogoSvgForTraining(svg: string): string | null {
  const sanitized = sanitizeLogoSvg(svg);
  if (!sanitized.startsWith("<svg")) return null;

  const viewBoxMatch = sanitized.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  const parts = viewBoxMatch?.[1]?.trim().split(/\s+/) ?? [];
  const width = Number(parts[2]) || 24;
  const height = Number(parts[3]) || width;
  const scale = TARGET_VIEWBOX / Math.max(width, height, 1);

  let inner = sanitized
    .replace(/^<svg[^>]*>/i, "")
    .replace(/<\/svg>\s*$/i, "")
    .replace(/<title[^>]*>[\s\S]*?<\/title>/gi, "")
    .replace(/\srole\s*=\s*["'][^"']*["']/gi, "")
    .replace(/\sxmlns\s*=\s*["'][^"']*["']/gi, "");

  inner = inner.replace(
    /\bfill\s*=\s*["'](?!none|currentColor)[^"']*["']/gi,
    'fill="currentColor"'
  );
  inner = inner.replace(
    /\bstroke\s*=\s*["'](?!none|currentColor)[^"']*["']/gi,
    'stroke="currentColor"'
  );

  inner = inner.replace(
    /<(path|circle|ellipse|rect|polygon|polyline|line)(\s[^>]*?)(\/?)>/gi,
    (match, tag: string, attrs: string, selfClose: string) => {
      const hasFill = /\bfill\s*=/i.test(attrs);
      const hasStroke = /\bstroke\s*=/i.test(attrs);
      let next = attrs;
      if (!hasFill && !hasStroke) {
        next += ' fill="currentColor"';
      }
      return `<${tag}${next}${selfClose}>`;
    }
  );

  const transform =
    Math.abs(scale - 1) > 0.001 ? ` transform="scale(${scale})"` : "";
  const wrapped = transform ? `<g${transform}>${inner}</g>` : inner;

  return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">${wrapped}</svg>`;
}
