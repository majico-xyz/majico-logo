import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", () => ({
  default: {
    existsSync: vi.fn(),
    readFileSync: vi.fn(),
  },
}));

vi.mock("@/lib/quiver/client", () => ({
  generateSvgWithQuiver: vi.fn(),
}));

vi.mock("@/lib/quiver/pricing", () => ({
  getDefaultLogoQuiverModel: vi.fn(() => "arrow-1.1"),
}));

vi.mock("@/lib/logo/sanitize", () => ({
  sanitizeLogoSvg: vi.fn((svg: string) => svg),
}));

vi.mock("@/lib/logo/semantic-ranking", () => ({
  buildLogoBrandText: vi.fn(),
  getRankedLogoReferencesForBrand: vi.fn(),
}));

describe("logo quiver pipeline", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env.LLM_PROVIDER = "openai";
    delete process.env.OPENAI_BASE_URL;
  });

  it("generates and sanitizes logo SVG from quiver prompt", async () => {
    process.env.QUIVER_AI_API_KEY = "test-key";
    const fs = await import("node:fs");
    vi.mocked(fs.default.existsSync).mockReturnValue(true);
    vi.mocked(fs.default.readFileSync).mockReturnValue(
      [
        "Product={{productName}}",
        "Story={{brandStory}}",
        "Positioning={{positioning}}",
        "Primary={{primaryArchetype}}",
        "Secondary={{secondaryArchetype}}",
        "Refs={{referenceExamples}}",
        "Hint={{variationHint}}",
      ].join("\n")
    );

    const { generateSvgWithQuiver } = await import("@/lib/quiver/client");
    const quiverMock = vi.mocked(generateSvgWithQuiver);
    quiverMock.mockResolvedValue({
      svgs: ["<svg><rect width='8' height='8'/></svg>"],
      credits: 5,
      requestId: "req-1",
    });
    const { sanitizeLogoSvg } = await import("@/lib/logo/sanitize");
    vi.mocked(sanitizeLogoSvg).mockReturnValue("<svg id='clean' />");
    vi.spyOn(Math, "random").mockReturnValue(0);

    const { generateLogoSvg } = await import("./generate");
    const result = await generateLogoSvg(
      {
        productName: "Nova",
        brandStory: "A modern workflow assistant",
        positioning: "Fast visual branding",
        primaryArchetype: "creator",
        secondaryArchetype: "sage",
      },
      [
        {
          id: "r1",
          name: "Ref One",
          description: "Rounded mark",
          archetypes: ["creator"],
          svg: "<svg><circle/></svg>",
        },
      ]
    );

    expect(result).toBe("<svg id='clean' />");
    expect(generateSvgWithQuiver).toHaveBeenCalledTimes(1);
    expect(generateSvgWithQuiver).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "arrow-1.1",
        n: 1,
        temperature: 0.4,
        topP: 0.95,
      })
    );
    expect(quiverMock.mock.calls[0]?.[0].prompt).toContain("Product=Nova");
    expect(quiverMock.mock.calls[0]?.[0].prompt).toContain("Example 1");
  });

  it("returns null when no logo provider is configured", async () => {
    delete process.env.QUIVER_AI_API_KEY;
    delete process.env.QUIVER_API_KEY;
    delete process.env.OPENAI_API_KEY;
    const { generateSvgWithQuiver } = await import("@/lib/quiver/client");
    const { generateLogoSvg } = await import("./generate");

    const result = await generateLogoSvg(
      {
        productName: "Nova",
        brandStory: null,
        positioning: null,
        primaryArchetype: "everyman",
        secondaryArchetype: null,
      },
      []
    );

    expect(result).toBeNull();
    expect(generateSvgWithQuiver).not.toHaveBeenCalled();
  });

  it("returns null for refine when quiver returns non-svg payload", async () => {
    process.env.QUIVER_AI_API_KEY = "test-key";
    const fs = await import("node:fs");
    vi.mocked(fs.default.existsSync).mockReturnValue(true);
    vi.mocked(fs.default.readFileSync).mockReturnValue(
      "Refine {{productName}} :: {{originalSvg}} :: {{userPrompt}}"
    );
    const { generateSvgWithQuiver } = await import("@/lib/quiver/client");
    vi.mocked(generateSvgWithQuiver).mockResolvedValue({
      svgs: ["not-an-svg"],
      credits: 1,
      requestId: "req-r",
    });

    const { refineLogoSvg } = await import("./generate");
    const result = await refineLogoSvg("<svg><path /></svg>", "", {
      productName: "Nova",
      brandStory: null,
      positioning: null,
      primaryArchetype: "creator",
      secondaryArchetype: null,
    });

    expect(result).toBeNull();
  });

  it("returns null for refine when quiver call fails", async () => {
    process.env.QUIVER_AI_API_KEY = "test-key";
    const fs = await import("node:fs");
    vi.mocked(fs.default.existsSync).mockReturnValue(true);
    vi.mocked(fs.default.readFileSync).mockReturnValue(
      "Refine {{productName}} :: {{originalSvg}} :: {{userPrompt}}"
    );
    const { generateSvgWithQuiver } = await import("@/lib/quiver/client");
    vi.mocked(generateSvgWithQuiver).mockRejectedValue(new Error("network"));

    const { refineLogoSvg } = await import("./generate");
    const result = await refineLogoSvg(
      "<svg><path /></svg>",
      "Make it cleaner",
      {
        productName: "Nova",
        brandStory: "Story",
        positioning: "Pos",
        primaryArchetype: "creator",
        secondaryArchetype: null,
      }
    );

    expect(result).toBeNull();
  });

  it("maps ranked references to worker logo reference shape", async () => {
    const { getRankedLogoReferencesForBrand } =
      await import("@/lib/logo/semantic-ranking");
    vi.mocked(getRankedLogoReferencesForBrand).mockResolvedValue([
      {
        id: "ref-1",
        name: "Reference",
        description: "Geometric icon",
        archetypes: ["creator"],
        svg: "<svg><circle /></svg>",
      },
    ] as any);

    const { getReferencesForArchetypes } = await import("./generate");
    const refs = await getReferencesForArchetypes(
      {} as never,
      {
        primaryArchetype: "creator",
        secondaryArchetype: null,
        brandTones: [],
        nicheIntent: null,
        brandStory: null,
      },
      1
    );

    expect(refs).toEqual([
      {
        id: "ref-1",
        name: "Reference",
        description: "Geometric icon",
        archetypes: ["creator"],
        svg: "<svg><circle /></svg>",
      },
    ]);
  });
});
