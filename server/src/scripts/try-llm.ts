import { createProvider } from "../llm/gemini";
import { extractItems } from "../pipeline/extract";
import { verifyItems } from "../pipeline/verifier";

async function main() {
  const text = process.argv.slice(2).join(" ") || "Build a modern website quickly.";
  console.log("Input:", JSON.stringify(text), "\n");

  const provider = createProvider();
  console.log("Provider:", provider.name);

  const started = Date.now();
  const result = await extractItems(provider, text);
  console.log(`LLM call took ${Date.now() - started} ms (attempts: ${result.attempts})\n`);

  if (!result.ok) {
    console.log("LLM FAILED:", result.error);
    return;
  }

  console.log("Raw items from the model:");
  console.log(JSON.stringify(result.items, null, 2), "\n");

  const { items, stats, rejected } = verifyItems(text, result.items);
  console.log("After verification:");
  for (const i of items) {
    console.log(`  [${i.status.toUpperCase()}] ${i.category}  quote="${i.quote}"  ${i.note ?? i.value ?? ""}`);
  }
  console.log("\nStats:", stats);
  console.log("Rejected claims:", rejected.length ? rejected : "none");
}

main().catch((e) => {
  console.error("Script error:", e instanceof Error ? e.message : e);
  process.exit(1);
});