import { generateText } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import 'dotenv/config';

const provider = createOpenAICompatible({
  name: 'nvidia',
  baseURL: 'https://integrate.api.nvidia.com/v1',
  apiKey: process.env.NVIDIA_API_KEY || "not-needed",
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
    messages: [{ role: "user", content: "Say hi" }],
  });
  console.log("RESULT KEYS:", Object.keys(result));
  console.log("TEXT:", result.text);
  console.log("REASONING:", result.reasoning);
  console.log("RAW RESPONSE:", JSON.stringify(result.response, null, 2));
}

main().catch(console.error);
