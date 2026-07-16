import { describe, it, expect } from "vitest";
import { sanitizeLogoSvg } from "./sanitize.js";

describe("sanitizeLogoSvg", () => {
  it("returns empty string for non-string or empty input", () => {
    expect(sanitizeLogoSvg("")).toBe("");
    expect(sanitizeLogoSvg("   ")).toBe("");
    expect(sanitizeLogoSvg(null as unknown as string)).toBe("");
    expect(sanitizeLogoSvg(undefined as unknown as string)).toBe("");
  });

  it("strips script tags", () => {
    const svg = '<svg><script>alert(1)</script><circle r="10"/></svg>';
    expect(sanitizeLogoSvg(svg)).not.toContain("<script>");
    expect(sanitizeLogoSvg(svg)).toContain("<circle");
  });

  it("strips event handlers", () => {
    const svg = '<svg><path onclick="evil()" onload="x()"/></svg>';
    expect(sanitizeLogoSvg(svg)).not.toMatch(/\s+on\w+\s*=/);
  });

  it("replaces external href with #", () => {
    const svg = '<svg><a href="https://evil.com">x</a></svg>';
    expect(sanitizeLogoSvg(svg)).toContain('href="#"');
  });

  it("preserves inline raster data URLs in image href", () => {
    const dataUrl =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><image href="${dataUrl}" width="1" height="1"/></svg>`;
    expect(sanitizeLogoSvg(svg)).toContain(dataUrl);
  });

  it("preserves xlink:href raster data URLs", () => {
    const dataUrl = "data:image/jpeg;base64,/9j/4AAQ";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><image xlink:href="${dataUrl}" width="8" height="8"/></svg>`;
    expect(sanitizeLogoSvg(svg)).toContain(dataUrl);
  });

  it("leaves fragment-only href", () => {
    const svg = '<svg><a href="#">link</a></svg>';
    expect(sanitizeLogoSvg(svg)).toContain('href="#"');
  });

  it("strips javascript: in attributes", () => {
    const svg = '<svg><a xlink:href="javascript:alert(1)">x</a></svg>';
    expect(sanitizeLogoSvg(svg)).not.toContain("javascript:");
  });

  it("returns trimmed output", () => {
    expect(sanitizeLogoSvg("  <svg/>  ")).toBe("<svg/>");
  });
});
