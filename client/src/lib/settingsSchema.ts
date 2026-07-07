// Phase 5 — derive the settings surface from the FROZEN config schema (invariant #1/#2: every
// toggle is a config key, no hand-maintained list, no code branch on a value). deriveSettings()
// walks the schema's user-facing sections and returns typed descriptors; SettingsPanel renders
// them and writes changes back through set-config, which the daemon re-validates against this
// same schema before persisting. Kept pure + headless so the verify harness can assert that every
// derived path exists in the schema.
import configSchema from "@thuraya/shared/schemas/config.schema.json";

export type SettingType = "enum" | "boolean" | "number" | "string";

export interface SettingDescriptor {
  /** Config path, e.g. ["interaction", "outputStyle"]. */
  path: string[];
  type: SettingType;
  enum?: string[];
  description?: string;
  nullable?: boolean;
}

// The sections surfaced as user toggles. transport/permissions/model/providers/capabilities/
// models/widgets stay EXPERT config (edited in files or by the assistant), not UI switches.
const UI_SECTIONS = ["language", "interaction", "fidelity", "sensors", "cost"] as const;

interface JsonSchemaProp {
  type?: string | string[];
  enum?: string[];
  description?: string;
  properties?: Record<string, JsonSchemaProp>;
}

function typeOf(prop: JsonSchemaProp): SettingType | null {
  if (prop.enum) return "enum";
  const types = Array.isArray(prop.type) ? prop.type : prop.type ? [prop.type] : [];
  if (types.includes("boolean")) return "boolean";
  if (types.includes("number") || types.includes("integer")) return "number";
  if (types.includes("string")) return "string";
  return null;
}

export function deriveSettings(schema: unknown = configSchema): SettingDescriptor[] {
  const root = (schema as { properties?: Record<string, JsonSchemaProp> }).properties ?? {};
  const out: SettingDescriptor[] = [];
  for (const section of UI_SECTIONS) {
    const sectionSchema = root[section];
    const props = sectionSchema?.properties;
    if (!props) continue;
    for (const [key, prop] of Object.entries(props)) {
      // Skip env-pointer keys and container props — they are not user toggles.
      if (/Env$/.test(key) || key === "overrides") continue;
      const t = typeOf(prop);
      if (!t) continue;
      const types = Array.isArray(prop.type) ? prop.type : prop.type ? [prop.type] : [];
      out.push({
        path: [section, key],
        type: t,
        enum: prop.enum,
        description: prop.description,
        nullable: types.includes("null"),
      });
    }
  }
  return out;
}

/** i18n key for a descriptor: settings.<section>.<key>. */
export function settingLabelKey(d: SettingDescriptor): string {
  return `settings.${d.path.join(".")}`;
}

/** Read a value from a nested config snapshot by descriptor path. */
export function readSetting(config: Record<string, unknown> | null | undefined, d: SettingDescriptor): unknown {
  let cur: unknown = config;
  for (const seg of d.path) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[seg];
  }
  return cur;
}

/** Build a nested patch object for a single descriptor path + value. */
export function buildPatch(d: SettingDescriptor, value: unknown): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  let cur = patch;
  for (let i = 0; i < d.path.length - 1; i++) {
    cur[d.path[i]] = {};
    cur = cur[d.path[i]] as Record<string, unknown>;
  }
  cur[d.path[d.path.length - 1]] = value;
  return patch;
}
