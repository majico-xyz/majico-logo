import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", () => ({
  default: {
    existsSync: vi.fn(() => true),
    readFileSync: vi.fn(() => "Product={{productName}}"),
  },
}));

vi.mock("@/lib/llm/chat-completion", () => ({
  runLoggedChatCompletion: vi.fn(),
}));

describe("generate-llm", () => {
  const envBackup = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env.AI_ENGINE_MODE = "real";
    process.env.LLM_PROVIDER = "ollama";
    process.env.OPENAI_BASE_URL = "http://127.0.0.1:11434/v1";
    delete process.env.OPENAI_API_KEY;
    delete process.env.QUIVER_AI_API_KEY;
    delete process.env.QUIVER_API_KEY;
  });

  afterEach(() => {
    process.env = { ...envBackup };
  });

  it("calls the LLM route when Ollama is selected without OPENAI_API_KEY", async () => {
    const { runLoggedChatCompletion } =
      await import("@/lib/llm/chat-completion");
    vi.mocked(runLoggedChatCompletion).mockResolvedValue({
      content: JSON.stringify({ svg: "<svg><circle /></svg>" }),
      response: null,
      cached: false,
    });

    const { generateLogoSvgWithLlm } = await import("./generate-llm");
    const result = await generateLogoSvgWithLlm(
      {
        productName: "Nova",
        brandStory: null,
        positioning: null,
        primaryArchetype: "everyman",
        secondaryArchetype: null,
      },
      []
    );

    expect(runLoggedChatCompletion).toHaveBeenCalledTimes(1);
    expect(result.svg).toContain("<svg");
    expect(result.provider).toBe("ollama");
  });
});
