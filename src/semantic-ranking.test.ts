import { describe, it, expect, vi, beforeEach } from "vitest";
import { embedTexts } from "@majico-xyz/llm";
import {
  buildLogoBrandText,
  getRankedLogoReferencesForBrand,
} from "./semantic-ranking.js";

vi.mock("@/lib/llm/embeddings", () => ({
  embedTexts: vi.fn(),
}));

const embedTextsMock = embedTexts as unknown as ReturnType<typeof vi.fn>;

describe("buildLogoBrandText", () => {
  it("builds a stable text blob from brand profile", () => {
    const text = buildLogoBrandText({
      primaryArchetype: "sage",
      secondaryArchetype: "explorer",
      brandTones: ["warm", "confident"],
      nicheIntent: "B2B SaaS founders",
      brandStory: "Helps founders tell a clear story.",
    });

    expect(text).toContain("Primary archetype: sage");
    expect(text).toContain("Secondary archetype: explorer");
    expect(text).toContain("Brand tones: warm, confident");
    expect(text).toContain("Niche/intent: B2B SaaS founders");
    expect(text).toContain("Brand story: Helps founders tell a clear story.");
  });
});

describe("getRankedLogoReferencesForBrand", () => {
  beforeEach(() => {
    embedTextsMock.mockReset();
  });

  function makeSupabaseMock(rows: any[]) {
    return {
      from() {
        return {
          select() {
            return {
              overlaps() {
                return {
                  limit() {
                    return Promise.resolve({ data: rows, error: null });
                  },
                };
              },
            };
          },
        };
      },
    } as any;
  }

  it("returns empty array when there are no rows", async () => {
    const supabase = makeSupabaseMock([]);
    const result = await getRankedLogoReferencesForBrand(
      supabase,
      {
        primaryArchetype: "sage",
        secondaryArchetype: null,
        brandTones: [],
        nicheIntent: null,
        brandStory: null,
      },
      5
    );

    expect(result).toEqual([]);
  });

  it("falls back to unranked candidates when embedding call returns no vector", async () => {
    embedTextsMock.mockResolvedValue([[]]);

    const rows = [
      {
        id: "1",
        name: "Logo A",
        description: "A logo",
        archetypes: ["sage"],
        source: "simple-icons",
        svg: "<svg></svg>",
        embedding: [1, 0],
      },
    ];
    const supabase = makeSupabaseMock(rows);

    const result = await getRankedLogoReferencesForBrand(
      supabase,
      {
        primaryArchetype: "sage",
        secondaryArchetype: null,
        brandTones: [],
        nicheIntent: null,
        brandStory: null,
      },
      5
    );

    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe("1");
  });

  it("sorts candidates by cosine similarity when embeddings are present", async () => {
    // Brand vector pointing mostly in +x
    embedTextsMock.mockResolvedValue([[1, 0]]);

    const rows = [
      {
        id: "a",
        name: "Logo A",
        description: "A",
        archetypes: ["sage"],
        source: "simple-icons",
        svg: "<svg></svg>",
        embedding: [0, 1],
      },
      {
        id: "b",
        name: "Logo B",
        description: "B",
        archetypes: ["sage"],
        source: "simple-icons",
        svg: "<svg></svg>",
        embedding: [1, 0],
      },
    ];
    const supabase = makeSupabaseMock(rows);

    const result = await getRankedLogoReferencesForBrand(
      supabase,
      {
        primaryArchetype: "sage",
        secondaryArchetype: null,
        brandTones: [],
        nicheIntent: null,
        brandStory: null,
      },
      5
    );

    expect(result.map((r) => r.id)).toEqual(["b", "a"]);
  });
});
