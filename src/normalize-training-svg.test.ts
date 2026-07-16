import { describe, expect, it } from "vitest";
import { normalizeLogoSvgForTraining } from "./normalize-training-svg.js";

describe("normalizeLogoSvgForTraining", () => {
  it("scales 24x24 simple-icons to 48x48 with currentColor", () => {
    const raw =
      '<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>Test</title><path d="M0 0h24v24H0z"/></svg>';
    const out = normalizeLogoSvgForTraining(raw);
    expect(out).toContain('viewBox="0 0 48 48"');
    expect(out).toContain('fill="currentColor"');
    expect(out).toContain('transform="scale(2)"');
    expect(out).not.toContain("<title>");
    expect(out).not.toContain('role="img"');
  });

  it("is idempotent for already-normalized SVG", () => {
    const raw =
      '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><path d="M24 4v40" stroke="currentColor" fill="none" stroke-width="2"/></svg>';
    const out = normalizeLogoSvgForTraining(raw);
    expect(out).toContain('viewBox="0 0 48 48"');
    expect(out).toContain("currentColor");
  });
});
