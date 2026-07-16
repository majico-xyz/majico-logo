import { describe, expect, it } from "vitest";
import {
  buildLogoLockups,
  LOCKUP_COLORWAYS,
  LOCKUP_VARIANTS,
  validateLockupSvg,
} from "./build-lockups.js";

const MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" stroke="currentColor" fill="none" stroke-width="4"/></svg>`;

describe("buildLogoLockups", () => {
  it("generates 4×3 grid", () => {
    const { lockups } = buildLogoLockups({
      markSvg: MARK,
      productName: "Acme",
      slug: "acme",
      accentHex: "#ff7800",
      headingFont: "Poppins",
    });
    expect(lockups.length).toBe(
      LOCKUP_VARIANTS.length * LOCKUP_COLORWAYS.length
    );
    expect(lockups.filter((l) => l.valid).length).toBeGreaterThanOrEqual(9);
    expect(lockups.every((l) => l.svg.includes("<svg"))).toBe(true);
  });

  it("sign variant always valid", () => {
    const { lockups } = buildLogoLockups({
      markSvg: MARK,
      productName: "Acme",
      slug: "acme",
      accentHex: "#ff7800",
      headingFont: "Poppins",
    });
    const signs = lockups.filter((l) => l.variant === "sign");
    expect(signs.every((s) => s.valid)).toBe(true);
  });
});

describe("validateLockupSvg", () => {
  it("rejects empty svg", () => {
    const issues = validateLockupSvg({
      svg: "",
      variant: "main",
      colorway: "black",
      productName: "Acme",
      accentHex: "#ff7800",
      layout: { markScale: 1, textSize: 22, gap: 12, stackGap: 10 },
    });
    expect(issues.some((i) => i.code === "empty")).toBe(true);
  });
});
