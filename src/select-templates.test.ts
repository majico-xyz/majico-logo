import { describe, it, expect, vi } from "vitest";

declare global {
  var __logoExcludeId: string | undefined;
}

vi.mock("@/lib/data/logo-templates", async (importOriginal) => {
  const mod =
    await importOriginal<typeof import("@/lib/data/logo-templates")>();
  const realGet = (id: string) => mod.LOGO_TEMPLATES.find((t) => t.id === id);
  return {
    ...mod,
    getTemplateById: (id: string) => {
      if (
        typeof globalThis.__logoExcludeId !== "undefined" &&
        id === globalThis.__logoExcludeId
      )
        return undefined;
      return realGet(id);
    },
  };
});

import {
  getTemplateIdsForProfile,
  getTemplatesForProfile,
  scoreTemplate,
} from "./select-templates.js";
import * as logoData from "@majico-xyz/data";

describe("logo select-templates", () => {
  it("getTemplateIdsForProfile returns deterministic set for same profile and seed", () => {
    const profile = {
      primaryArchetype: "sage",
      secondaryArchetype: null,
      archetypeBalance: 0.5,
    };
    const a = getTemplateIdsForProfile(profile, 0, 20);
    const b = getTemplateIdsForProfile(profile, 0, 20);
    expect(a).toEqual(b);
    expect(a.length).toBe(20);
  });

  it("getTemplateIdsForProfile returns different set for different seed", () => {
    const profile = {
      primaryArchetype: "hero",
      secondaryArchetype: null,
      archetypeBalance: 0.5,
    };
    const a = getTemplateIdsForProfile(profile, 0, 20);
    const b = getTemplateIdsForProfile(profile, 1, 20);
    expect(a).not.toEqual(b);
  });

  it("getTemplatesForProfile returns objects with id, name, svg", () => {
    const profile = {
      primaryArchetype: "everyman",
      secondaryArchetype: null,
      archetypeBalance: 0.5,
    };
    const templates = getTemplatesForProfile(profile, 0, 5);
    expect(templates.length).toBe(5);
    templates.forEach((t) => {
      expect(t).toHaveProperty("id");
      expect(t).toHaveProperty("name");
      expect(t).toHaveProperty("svg");
      expect(t.svg.length).toBeGreaterThan(0);
    });
  });

  it("getTemplateIdsForProfile excludes given template IDs (uniqueness policy)", () => {
    const profile = {
      primaryArchetype: "sage",
      secondaryArchetype: null,
      archetypeBalance: 0.5,
    };
    const withoutExclusion = getTemplateIdsForProfile(profile, 0, 20);
    const firstFive = withoutExclusion.slice(0, 5);
    const withExclusion = getTemplateIdsForProfile(profile, 0, 20, firstFive);
    expect(withExclusion.length).toBeLessThanOrEqual(20);
    firstFive.forEach((id) => expect(withExclusion).not.toContain(id));
  });

  it("getTemplateIdsForProfile uses secondaryArchetype and archetypeBalance when provided", () => {
    const profile = {
      primaryArchetype: "sage",
      secondaryArchetype: "creator",
      archetypeBalance: 0.2,
    };
    const ids = getTemplateIdsForProfile(profile, 42, 10);
    expect(ids.length).toBe(10);
  });

  it("getTemplateIdsForProfile defaults primary to everyman when null", () => {
    const ids = getTemplateIdsForProfile(
      {
        primaryArchetype: null,
        secondaryArchetype: null,
        archetypeBalance: 0.5,
      },
      0,
      5
    );
    expect(ids.length).toBe(5);
  });

  it("getTemplateIdsForProfile defaults archetypeBalance to 0.5 when not a number", () => {
    const ids = getTemplateIdsForProfile(
      {
        primaryArchetype: "hero",
        secondaryArchetype: null,
        archetypeBalance: NaN,
      },
      0,
      5
    );
    expect(ids.length).toBe(5);
  });

  it("getTemplateIdsForProfile defaults archetypeBalance to 0.5 when undefined", () => {
    const ids = getTemplateIdsForProfile(
      {
        primaryArchetype: "sage",
        secondaryArchetype: null,
        archetypeBalance: undefined as unknown as number,
      },
      0,
      5
    );
    expect(ids.length).toBe(5);
  });

  it("scoreTemplate returns 0 for unknown template id", () => {
    expect(scoreTemplate("nonexistent-id", "sage", null, 0.5)).toBe(0);
  });

  it("getTemplatesForProfile filters out missing templates (fallback id, name, empty svg)", () => {
    const profile = {
      primaryArchetype: "everyman" as const,
      secondaryArchetype: null,
      archetypeBalance: 0.5,
    };
    const ids = getTemplateIdsForProfile(profile, 0, 20);
    const idToExclude = ids[0];
    globalThis.__logoExcludeId = idToExclude;
    try {
      const templates = getTemplatesForProfile(profile, 0, 20);
      expect(templates.every((t) => t.svg.length > 0)).toBe(true);
      expect(templates.some((t) => t.id === idToExclude)).toBe(false);
    } finally {
      delete globalThis.__logoExcludeId;
    }
  });
});
