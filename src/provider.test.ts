import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  getLogoGenUnavailableReason,
  hasLogoLlmRoute,
  resolveLogoGenBackend,
} from "./provider.js";

describe("logo provider", () => {
  const envBackup = { ...process.env };

  beforeEach(() => {
    process.env.AI_ENGINE_MODE = "real";
    delete process.env.QUIVER_AI_API_KEY;
    delete process.env.QUIVER_API_KEY;
    delete process.env.OPENAI_BASE_URL;
    process.env.LLM_PROVIDER = "openai";
  });

  afterEach(() => {
    process.env = { ...envBackup };
  });

  it("prefers Ollama LLM when LLM_PROVIDER=ollama", () => {
    process.env.LLM_PROVIDER = "ollama";
    process.env.OPENAI_API_KEY = "ollama";
    process.env.OPENAI_BASE_URL = "http://127.0.0.1:11434/v1";
    process.env.QUIVER_AI_API_KEY = "quiver-key";

    expect(resolveLogoGenBackend()).toBe("llm");
    expect(hasLogoLlmRoute()).toBe(true);
  });

  it("uses Quiver when Ollama is not selected and key is set", () => {
    process.env.OPENAI_API_KEY = "sk-test-key";
    process.env.QUIVER_AI_API_KEY = "quiver-key";

    expect(resolveLogoGenBackend()).toBe("quiver");
  });

  it("falls back to OpenAI LLM when no Quiver key", () => {
    process.env.OPENAI_API_KEY = "sk-test-key";

    expect(resolveLogoGenBackend()).toBe("llm");
  });

  it("returns null in mock engine mode", () => {
    process.env.AI_ENGINE_MODE = "mock";
    process.env.QUIVER_AI_API_KEY = "quiver-key";

    expect(resolveLogoGenBackend()).toBeNull();
  });

  it("explains missing providers in unavailable reason", () => {
    delete process.env.OPENAI_API_KEY;
    expect(getLogoGenUnavailableReason()).toContain("QUIVER_AI_API_KEY");
  });
});
