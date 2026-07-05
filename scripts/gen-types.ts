// Generate TypeScript types from the frozen JSON Schemas so types and runtime
// validation share one source of truth. Run via `npm run build:types`.
import { compile } from "json-schema-to-typescript";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const schemaDir = join(here, "..", "shared", "schemas");
const out = join(here, "..", "shared", "src", "types.gen.ts");

const files: Array<[string, string]> = [
  ["tool-result.schema.json", "ToolResult"],
  ["visualization.schema.json", "Visualization"],
  ["stream-event.schema.json", "StreamEvent"],
  ["star-event.schema.json", "StarEvent"],
  ["config.schema.json", "ThurayaConfig"],
];

const opts = {
  bannerComment:
    "// AUTO-GENERATED from shared/schemas/*.json by scripts/gen-types.ts. Do not edit by hand.",
  additionalProperties: false,
  style: { singleQuote: false },
} as const;

let body = "";
let banner = opts.bannerComment + "\n";
for (const [file, name] of files) {
  const schema = JSON.parse(readFileSync(join(schemaDir, file), "utf8"));
  const ts = await compile(schema, name, { ...opts, bannerComment: "" });
  body += ts + "\n";
}

writeFileSync(out, banner + "\n" + body, "utf8");
console.log(`Wrote ${out}`);
