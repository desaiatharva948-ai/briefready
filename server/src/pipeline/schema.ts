import { z } from "zod";
import { CATEGORY_IDS } from "../types";

/** One item as returned by the LLM (before verification). */
export const llmItemSchema = z.object({
  category: z.enum(CATEGORY_IDS),
  status: z.enum(["confirmed", "unclear", "missing"]),
  value: z.string().nullable().optional(),
  quote: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
});

export type LlmItem = z.infer<typeof llmItemSchema>;

const envelopeSchema = z.object({
  items: z.array(z.unknown()),
});

const MAX_ITEMS = 60;

export type ParseResult =
  | { ok: true; items: LlmItem[]; invalidCount: number }
  | { ok: false; error: string };

function stripFences(raw: string): string {
  const trimmed = raw.trim();
  const m = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return m ? m[1] : trimmed;
}

/**
 * Parses the raw LLM text.
 * - Whole response must be JSON with an `items` array, otherwise ok:false.
 * - Each item is validated on its own; invalid ones are dropped and counted.
 */
export function parseLlmOutput(raw: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(stripFences(raw));
  } catch {
    return { ok: false, error: "Response was not valid JSON" };
  }

  const envelope = envelopeSchema.safeParse(json);
  if (!envelope.success) {
    return { ok: false, error: "Response did not contain an items array" };
  }

  const items: LlmItem[] = [];
  let invalidCount = 0;

  for (const candidate of envelope.data.items.slice(0, MAX_ITEMS)) {
    const parsed = llmItemSchema.safeParse(candidate);
    if (parsed.success) items.push(parsed.data);
    else invalidCount++;
  }

  return { ok: true, items, invalidCount };
}