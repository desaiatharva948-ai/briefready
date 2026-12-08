
/** Any LLM backend must implement this. The pipeline only knows this interface. */
export interface LlmProvider {
  readonly name: string;

  /** Sends a system prompt and a user prompt, returns the raw text (expected to be JSON). */
  generateJson(system: string, user: string): Promise<string>;
}

/** Rejects if `promise` takes longer than `ms`. */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`LLM call timed out after ${ms} ms`)),
      ms
    );
  });

  return Promise.race([promise, timeout]).finally(() =>
    clearTimeout(timer)
  );
}
