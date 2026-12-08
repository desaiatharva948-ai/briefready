import { config } from "../config";
import { withTimeout } from "./provider";
import type { LlmProvider } from "./provider";

/** The small part of the Gemini client we use. Avoids importing ESM-only types. */
interface GenAiClient {
  models: {
    generateContent(args: {
      model: string;
      contents: string;
      config: Record<string, unknown>;
    }): Promise<{ text?: string }>;
  };
}

export class GeminiProvider implements LlmProvider {
  readonly name: string;
  private clientPromise: Promise<GenAiClient> | null = null;

  constructor(
    private apiKey: string,
    private model: string,
    private timeoutMs: number
  ) {
    this.name = `gemini:${model}`;
  }

  /** Loads the ESM-only package with a dynamic import, once. */
  private getClient(): Promise<GenAiClient> {
    if (!this.clientPromise) {
      this.clientPromise = import("@google/genai").then(
        ({ GoogleGenAI }) => new GoogleGenAI({ apiKey: this.apiKey }) as unknown as GenAiClient
      );
    }
    return this.clientPromise;
  }

  async generateJson(system: string, user: string): Promise<string> {
    const client = await this.getClient();

    const call = client.models.generateContent({
      model: this.model,
      contents: user,
      config: {
        systemInstruction: system,
        responseMimeType: "application/json",
        temperature: 0,
        // Flash models can skip "thinking": faster and cheaper for extraction.
          ...(this.model.includes("2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      },
    });

    const response = await withTimeout(call, this.timeoutMs);
    const text = response.text;
    if (!text) throw new Error("Empty response from model");
    return text;
  }
}

/** Throws if no key is configured. The pipeline catches this and uses the rules-only fallback. */
export function createProvider(): LlmProvider {
  if (!config.geminiApiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }
  return new GeminiProvider(config.geminiApiKey, config.geminiModel, config.llmTimeoutMs);
}