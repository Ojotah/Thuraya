import { resolve } from "node:path";
import { buildRuntime } from "../daemon/src/daemon.ts";

async function main() {
  const runtime = await buildRuntime();
  
  console.log("=== Dynamic Model Injection ===");
  const nvidiaModels = runtime.config.models?.registry?.filter(m => m.id.startsWith("nvidia/"));
  console.log(`NVIDIA Models injected from env: ${nvidiaModels?.length || 0}`);
  for (const m of nvidiaModels || []) {
    console.log(`  - ${m.id}`);
  }

  const defaultChatModel = (runtime.config.model as any).chatEnv ? process.env[(runtime.config.model as any).chatEnv]! : (runtime.config.model as any).chat;
  console.log(`\nDefault Chat Model: ${defaultChatModel}`);

  const sky = runtime.skyEngine.createSky();
  console.log(`\n=== Testing Model Picker Tools ===`);
  const listModelsTool = runtime.registry.get("list_models");
  if (listModelsTool) {
    const listResult = await listModelsTool.execute({}, { skyId: sky.id, modality: "text" });
    console.log("list_models output:", JSON.stringify(listResult, null, 2));
  }

  console.log(`\n=== Testing NVIDIA Reasoning Adapter ===`);
  const adapter = runtime.adapter;
  console.log(`Adapter modelId: ${adapter.modelId}`);
  
  if (adapter.modelId.includes("nemotron")) {
    console.log("Testing generation with Nemotron...");
    try {
      const result = await adapter.send(
        [{ role: "user", content: "Explain the philosophy of determinism in one paragraph. Share your reasoning." }],
        []
      );
      
      console.log(`\nTool Calls (Should include reasoning star if supported):`);
      for (const tc of result.toolCalls) {
        if (tc.name === "open_star") {
           console.log(`  - [Injected Star]: ${(tc.args as any).title}`);
           console.log(`    Content length: ${(tc.args as any).payload?.text?.length ?? 0} chars`);
        }
      }
      
      console.log(`\nFinal Text:`);
      console.log(result.text); console.log("Reasoning:", result.reasoning);
    } catch (err) {
      console.error("Failed to call adapter:", err);
    }
  }

  await runtime.close();
}

main().catch(console.error);
