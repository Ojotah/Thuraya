import { buildRuntime } from "../daemon/src/daemon.ts";
import { runTurn } from "../daemon/src/orchestrator.ts";
import { buildAdapterForModel } from "../daemon/src/model/providers.ts";

async function main() {
  const runtime = await buildRuntime();
  const sky = runtime.skyEngine.createSky();
  console.log("Running turn...");
  
  const nemotronAdapter = buildAdapterForModel(runtime.config, "nvidia/nemotron-3-super-120b-a12b");
  
  // Override route to force nemotron
  runtime.deps.route = () => ({ adapter: nemotronAdapter, modelId: "nvidia/nemotron-3-super-120b-a12b", reason: "forced" });

  await runTurn(
    { text: "what is determinism?", skyId: sky.id, emit: (ev) => console.log("EVENT:", JSON.stringify(ev)) },
    runtime.deps
  );

  await runtime.close();
}
main().catch(console.error);
