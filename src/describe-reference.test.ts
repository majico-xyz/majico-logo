import { describe, it, expect } from "vitest";
import { isRealOpenAiApiKey } from "@majico-xyz/llm";
import { describeLogoReference } from "./describe-reference.js";
import { LOGO_TEMPLATES } from "@majico-xyz/data";
import { ARCHETYPES } from "@majico-xyz/data";

const VALID_IDS = new Set(ARCHETYPES.map((a) => a.id));

describe("describeLogoReference", () => {
  it("returns valid archetype_ids and non-empty description for one logo when API key is set", async () => {
    const template = LOGO_TEMPLATES[0];
    const result = await describeLogoReference(template.svg, template.name);

    if (!isRealOpenAiApiKey(process.env.OPENAI_API_KEY)) {
      expect(result).toBeNull();
      return;
    }

    expect(result).not.toBeNull();
    expect(result!.archetype_ids.length).toBeGreaterThanOrEqual(1);
    expect(result!.archetype_ids.length).toBeLessThanOrEqual(3);
    result!.archetype_ids.forEach((id) => {
      expect(VALID_IDS.has(id)).toBe(true);
    });
    expect(typeof result!.description).toBe("string");
    expect(result!.description.length).toBeGreaterThan(0);
    expect(result!.description.length).toBeLessThanOrEqual(500);
  }, 15000);
});
