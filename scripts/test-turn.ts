import { buildRuntime } from "../daemon/src/daemon.ts";
import { runTurn } from "../daemon/src/orchestrator.ts";

async function main() {
  const runtime = await buildRuntime();
  const sky = runtime.skyEngine.createSky();
  console.log("Running turn...");
  
  await runTurn(
    { text: "hello", skyId: sky.id, emit: (ev) => console.log("EVENT:", JSON.stringify(ev)) },
    runtime.deps
  );

  await runtime.close();
}
main().catch(console.error);
