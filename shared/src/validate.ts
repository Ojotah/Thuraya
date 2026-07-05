// Boundary validators — the frozen contracts (§18.3) are enforced HERE and only here.
// Every daemon/client boundary imports these so a malformed envelope can never propagate.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Ajv, { type ValidateFunction, type ErrorObject } from "ajv";
import addFormats from "ajv-formats";

const here = dirname(fileURLToPath(import.meta.url));
const schemaDir = join(here, "..", "schemas");

function load(name: string): object {
  return JSON.parse(readFileSync(join(schemaDir, name), "utf8"));
}

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

export const schemas = {
  toolResult: load("tool-result.schema.json"),
  visualization: load("visualization.schema.json"),
  streamEvent: load("stream-event.schema.json"),
  starEvent: load("star-event.schema.json"),
  config: load("config.schema.json"),
} as const;

const validators: Record<keyof typeof schemas, ValidateFunction> = {
  toolResult: ajv.compile(schemas.toolResult),
  visualization: ajv.compile(schemas.visualization),
  streamEvent: ajv.compile(schemas.streamEvent),
  starEvent: ajv.compile(schemas.starEvent),
  config: ajv.compile(schemas.config),
};

export class ContractError extends Error {
  constructor(
    public contract: string,
    public errors: ErrorObject[] | null | undefined,
  ) {
    super(
      `${contract} failed contract validation:\n` +
        (errors ?? []).map((e) => `  - ${e.instancePath || "(root)"} ${e.message}`).join("\n"),
    );
    this.name = "ContractError";
  }
}

function makeAssert(key: keyof typeof schemas, label: string) {
  const v = validators[key];
  return <T>(value: unknown): T => {
    if (!v(value)) throw new ContractError(label, v.errors);
    return value as T;
  };
}

/** Compile any ad-hoc JSON Schema (e.g. a tool's inputSchema) and return a reusable validator. */
export function compileSchema(schema: object): ValidateFunction {
  return ajv.compile(schema);
}

/** Format ajv errors into a compact, model-facing string (used by the reliability wrapper). */
export function formatErrors(errors: ErrorObject[] | null | undefined): string {
  return (errors ?? [])
    .map((e) => `${e.instancePath || "(root)"} ${e.message}${e.params ? " " + JSON.stringify(e.params) : ""}`)
    .join("; ");
}

export const assertToolResult = makeAssert("toolResult", "ToolResult");
export const assertVisualization = makeAssert("visualization", "Visualization");
export const assertStreamEvent = makeAssert("streamEvent", "StreamEvent");
export const assertStarEvent = makeAssert("starEvent", "StarEvent");
export const assertConfig = makeAssert("config", "ThurayaConfig");
