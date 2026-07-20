// The star-kind registry + THE single star-name ↔ kind mapping (THURAYA-PLAN.md Phase 1,
// standing note §7 "Naming registry"). This file is the one place a star kind is given its
// astronomical identity — daemon and client both import it, so the drift previously seen
// between mockups and code cannot recur. The kind list itself is frozen in
// shared/schemas/star-event.schema.json (schema = source of truth; this registry is checked
// against the generated StarEvent type at compile time via Record<StarKind, …>).
//
// Naming follows the design's Arabic-primary etymology (client catalog S-38): every kind's
// designation is a real IAU name of Arabic origin, chosen for its meaning.
import type { StarEvent } from "./types.gen.ts";

export type StarKind = StarEvent["kind"];
export type StarAction = StarEvent["action"];
export type StarStateName = StarEvent["state"];

export interface StarName {
  latin: string;
  arabic: string;
}

export interface StarKindInfo {
  kind: StarKind;
  /** The kind's fixed astronomical identity — the frozen name ↔ kind mapping. */
  designation: StarName;
  label: { en: string; ar: string };
  /**
   * Model-facing description: what this star kind is FOR. Used in the star tools' schemas so
   * the model — not the user — decides which star to open from the request.
   */
  description: string;
  /** Legacy client kind strings this canonical kind absorbs (pre-Phase-1 "+ menu" ids). */
  aliases: readonly string[];
}

/**
 * The frozen star-kind catalog. Keyed as Record<StarKind, …> so adding/removing a kind in the
 * schema without updating this registry (or vice versa) is a COMPILE error, not silent drift.
 */
export const STAR_KINDS: Record<StarKind, StarKindInfo> = {
  status: {
    kind: "status",
    designation: { latin: "Sadr", arabic: "الصدر" }, // "the chest/heart" — the system's vitals
    label: { en: "Status", ar: "الحالة" },
    description: "Live system/device status and vitals widgets (CPU, memory, disk, battery, network).",
    aliases: ["vitals"],
  },
  plan: {
    kind: "plan",
    designation: { latin: "Alkaid", arabic: "القائد" }, // "the leader" — leads the work
    label: { en: "Plan", ar: "الخطة" },
    description: "A living plan/todo that rewrites itself as the user and assistant decide things; steps, progress, decisions.",
    aliases: ["plan"],
  },
  research: {
    kind: "research",
    designation: { latin: "Aldebaran", arabic: "الدَّبَران" }, // "the follower" — follows Thuraya across the sky, as research follows leads
    label: { en: "Research", ar: "البحث" },
    description: "A research task that fills in over time: question, sources, findings, synthesis.",
    aliases: [],
  },
  chat: {
    kind: "chat",
    designation: { latin: "Altair", arabic: "الطائر" }, // "the flier" — carries the words
    label: { en: "Chat", ar: "المحادثة" },
    description: "A focused conversation thread as its own star (a side conversation or transcript).",
    aliases: ["chat"],
  },
  files: {
    kind: "files",
    designation: { latin: "Baten Kaitos", arabic: "بطن القيطس" }, // "the whale's belly" — where things are kept
    label: { en: "Files", ar: "الملفات" },
    description: "File browser or file/document viewer: directories, documents, previews.",
    aliases: ["files"],
  },
  terminal: {
    kind: "terminal",
    designation: { latin: "Saiph", arabic: "سيف الجبار" }, // "the giant's sword" — the sharp tool
    label: { en: "Terminal", ar: "الطرفية" },
    description: "A developer terminal / command session star (output, code, diffs).",
    aliases: ["terminal"],
  },
  web: {
    kind: "web",
    designation: { latin: "Gienah", arabic: "جناح الغراب" }, // "the wing" — flight across the web
    label: { en: "Web", ar: "الويب" },
    description: "Web search results, a full-page browser view, or reader-mode content. Use for user-facing web browsing and search.",
    aliases: ["browser"],
  },
  memory: {
    kind: "memory",
    designation: { latin: "Kochab", arabic: "الكوكب" }, // the old pole star — what everything turns around
    label: { en: "Memory", ar: "الذاكرة" },
    description: "Remembered facts, skills, and recalled context. Also the ONLY reserved cross-sky data channel (Phase 4).",
    aliases: [],
  },
  settings: {
    kind: "settings",
    designation: { latin: "Mintaka", arabic: "المنطقة" }, // "the belt" — what holds the fit together
    label: { en: "Settings", ar: "الإعدادات" },
    description: "Settings and configuration surfaces (language, model, sensors, fidelity).",
    aliases: [],
  },
  media: {
    kind: "media",
    designation: { latin: "Vega", arabic: "النسر الواقع" }, // in Lyra, the lyre — music and media
    label: { en: "Media", ar: "الوسائط" },
    description: "Image/audio/video viewers and galleries.",
    aliases: [],
  },
  note: {
    kind: "note",
    designation: { latin: "Alcor", arabic: "السها" }, // the faint companion star — a small marker
    label: { en: "Note", ar: "الملاحظة" },
    description: "A small text note or scratch content.",
    aliases: ["note"],
  },
  widget: {
    kind: "widget",
    designation: { latin: "Mirzam", arabic: "المرزم" }, // "the herald" — announces data
    label: { en: "Widget", ar: "الأداة" },
    description: "A generic data widget when no specific kind fits (tables, gauges, timers, small tools).",
    aliases: [],
  },
  thinking: {
    kind: "thinking",
    designation: { latin: "Rasalgethi", arabic: "رأس الجاثي" }, // "the kneeler's head" — the mind at work
    label: { en: "Thinking", ar: "التفكير" },
    // APP-OWNED, not model-openable: the orchestrator narrates the live conversation into this
    // one star per sky — each turn's user message, the model's reasoning while it thinks, then
    // the final answer. Excluded from the model-facing star tools (see daemon tools/stars.ts).
    description: "The running thought stream for the sky: each turn's user message, the model's reasoning, and its answer.",
    aliases: [],
  },
};

/** The frozen kind ids, in catalog order (matches the schema enum — checked by verify:p1). */
export const STAR_KIND_IDS = Object.keys(STAR_KINDS) as StarKind[];

export function starKindInfo(kind: StarKind): StarKindInfo {
  return STAR_KINDS[kind];
}

/** Resolve a legacy (pre-Phase-1 "+ menu") client kind string to its canonical StarKind. */
export function canonicalKind(id: string): StarKind | null {
  if (id in STAR_KINDS) return id as StarKind;
  for (const info of Object.values(STAR_KINDS)) {
    if (info.aliases.includes(id)) return info.kind;
  }
  return null;
}

// ── Instance-name catalog ─────────────────────────────────────────────────────
// Star INSTANCES (windows) also get a unique astronomical name for their lifetime — this is
// the design's S-38 catalog, canonical here since Phase 1 moved star creation into the daemon
// (the StarEngine assigns names now; client/src/lib/starNames.ts remains for legacy surfaces).

export const STAR_CATALOG: StarName[] = [
  { latin: "Aldebaran", arabic: "الدَّبَران" },
  { latin: "Altair", arabic: "الطائر" },
  { latin: "Vega", arabic: "النسر الواقع" },
  { latin: "Rigel", arabic: "رِجْل الجبار" },
  { latin: "Deneb", arabic: "ذنب الدجاجة" },
  { latin: "Sirius", arabic: "الشِّعرى" },
  { latin: "Betelgeuse", arabic: "إبط الجوزاء" },
  { latin: "Fomalhaut", arabic: "فم الحوت" },
  { latin: "Canopus", arabic: "سهيل" },
  { latin: "Antares", arabic: "قلب العقرب" },
  { latin: "Spica", arabic: "السماك الأعزل" },
  { latin: "Alnitak", arabic: "النطاق" },
  { latin: "Alnilam", arabic: "النظام" },
  { latin: "Mintaka", arabic: "المنطقة" },
  { latin: "Markab", arabic: "متن الفرس" },
  { latin: "Enif", arabic: "الأنف" },
  { latin: "Thuban", arabic: "الثعبان" },
  { latin: "Alphard", arabic: "الفرد" },
  { latin: "Gienah", arabic: "جناح الغراب" },
  { latin: "Alkaid", arabic: "القائد" },
  { latin: "Algol", arabic: "الغول" },
  { latin: "Pherkad", arabic: "الفرقدان" },
  { latin: "Sadr", arabic: "الصدر" },
  { latin: "Saiph", arabic: "سيف الجبار" },
  { latin: "Wezen", arabic: "الوزن" },
  { latin: "Mirzam", arabic: "المرزم" },
  { latin: "Alcor", arabic: "السها" },
  { latin: "Arcturus", arabic: "السماك الرامح" },
  { latin: "Alphecca", arabic: "منير الفكة" },
  { latin: "Rasalhague", arabic: "رأس الحواء" },
  { latin: "Rasalgethi", arabic: "رأس الجاثي" },
  { latin: "Kochab", arabic: "الكوكب" },
  { latin: "Merak", arabic: "المِرَاق" },
  { latin: "Dubhe", arabic: "الدُّب" },
  { latin: "Megrez", arabic: "المِغرَز" },
  { latin: "Alioth", arabic: "الجَون" },
  { latin: "Mizar", arabic: "الميزر" },
  { latin: "Caph", arabic: "الكف" },
  { latin: "Schedar", arabic: "الصدر" },
  { latin: "Diphda", arabic: "ضِفدَع" },
  { latin: "Hadar", arabic: "الحضار" },
  { latin: "Zubenelgenubi", arabic: "الزُّبانى الجنوبي" },
  { latin: "Baten Kaitos", arabic: "بطن القيطس" },
];

/**
 * Assign an instance name not already in use (per sky). Falls back to a numeric suffix when
 * the catalog is exhausted — never crashes on many open stars.
 */
export function assignStarName(taken: Set<string>): StarName {
  for (const candidate of STAR_CATALOG) {
    if (!taken.has(candidate.latin)) return candidate;
  }
  let i = 1;
  while (taken.has(`${STAR_CATALOG[0].latin} ${i}`)) i++;
  return { latin: `${STAR_CATALOG[0].latin} ${i}`, arabic: `${STAR_CATALOG[0].arabic} ${i}` };
}
