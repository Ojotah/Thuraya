import { generateText } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

const provider = createOpenAICompatible({
  name: 'nvidia',
  baseURL: 'https://integrate.api.nvidia.com/v1',
  apiKey: process.env.NVIDIA_API_KEY || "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",
  fetch: async (url, options) => {
    if (options?.body) {
      const body = JSON.parse(options.body);
      if (body.model && !body.model.startsWith("nvidia/")) {
        body.model = `nvidia/${body.model}`;
      }
      if (body.model?.includes('nemotron')) {
         body.reasoning_budget = 16384;
         body.chat_template_kwargs = { "enable_thinking": true };
      }
      options.body = JSON.stringify(body);
    }
    return fetch(url, options);
  }
});

async function main() {
  const result = await generateText({
    model: provider("nvidia/nemotron-3-super-120b-a12b"),
    messages: [{ role: "user", content: "Say exactly 'hi' and nothing else." }],
  });
  console.log("RESULT KEYS:", Object.keys(result));
  console.log("TEXT:", result.text);
  console.log("REASONING:", (result as any).reasoning);
  console.log("RAW RESPONSE:", JSON.stringify((result as any).response, null, 2));
}

main().catch(console.error);
