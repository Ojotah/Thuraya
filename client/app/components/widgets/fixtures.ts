// Typed demo Visualization payloads (U9 fixtures.ts) — one per envelope type, so the
// gallery + any host star can render all 7 widget kinds without a real producer (P5;
// P6 wires `stream`). Imports the frozen `Visualization` type from @thuraya/shared.
import type { Visualization } from "@thuraya/shared";
import type { PlanFlowData } from "./PlanFlow.tsx";
import type { ProgressData } from "./Progress.tsx";
import type { FileTreeData } from "./FileTree.tsx";
import type { GaugesData } from "./Gauges.tsx";
import type { ComparisonData } from "./Comparison.tsx";
import type { TimelineData } from "./Timeline.tsx";
import type { MediaData } from "./Media.tsx";

export const planFlowFixture: Visualization & { data: PlanFlowData } = {
  type: "plan_flow",
  stream: null,
  data: {
    steps: [
      { title: "اقرأ البيانات", status: "done", meta: "3.2s · 1,204 rows" },
      { title: "حلّل الاتجاهات — يعمل الآن", status: "running", etaSeconds: 40 },
      { title: "اكتب التقرير ولوّح لي", status: "pending" },
    ],
  },
};

export const progressFixture: Visualization & { data: ProgressData } = {
  type: "progress",
  stream: null,
  data: {
    status: "running",
    percent: 63,
    etaSeconds: 20,
    logLine: "$ sudo apt install ffmpeg",
  },
};

export const progressDoneFixture: Visualization & { data: ProgressData } = {
  type: "progress",
  stream: null,
  data: {
    status: "done",
    percent: 100,
    logLine: "$ sudo apt install ffmpeg",
    doneMessage: "اكتمل — أضفتُه لسجل «ما ثبّته الثريّا». تراجُع متاح.",
  },
};

export const fileTreeFixture: Visualization & { data: FileTreeData } = {
  type: "file_tree",
  stream: null,
  data: {
    root: {
      name: "سماء العمل",
      kind: "folder",
      expanded: true,
      children: [
        {
          name: "الثريّا",
          kind: "folder",
          selected: true,
          expanded: true,
          children: [
            { name: "تقرير-الربع-الثاني.pdf", kind: "file", glyphColor: "var(--th-tier3-icon)" },
            { name: "sky_engine.py", kind: "file", glyphColor: "var(--th-code-type)" },
          ],
        },
        { name: "التقارير", kind: "folder", children: [] },
        { name: "الوسائط", kind: "folder", children: [] },
      ],
    },
  },
};

export const gaugesFixture: Visualization & { data: GaugesData } = {
  type: "gauges",
  stream: null,
  data: {
    rings: [
      { label: "CPU", value: 0.42, r: 26, color: "var(--th-gold)" },
      { label: "RAM", value: 0.61, r: 22, color: "var(--th-info-hi)" },
      { label: "DISK", value: 0.28, r: 44, color: "var(--th-success-hi)" },
    ],
    bars: [
      { label: "تخطيط", value: 0.22, color: "var(--th-info-hi)", valueText: "9.4K" },
      { label: "تنفيذ", value: 0.58, color: "var(--th-gold)", valueText: "24.8K" },
      { label: "تلخيص", value: 0.2, color: "var(--th-success-hi)", valueText: "8.6K" },
    ],
  },
};

export const comparisonFixture: Visualization & { data: ComparisonData } = {
  type: "comparison",
  stream: null,
  data: {
    columns: { category: "الفئة", count: "عدد", trend: "الاتجاه" },
    rows: [
      { category: "مبيعات مباشرة", count: 642, trend: "up", trendPercent: 12 },
      { category: "اشتراكات", count: 418, trend: "up", trendPercent: 4 },
      { category: "مرتجعات", count: 144, trend: "down", trendPercent: 9 },
    ],
  },
};

export const timelineFixture: Visualization & { data: TimelineData } = {
  type: "timeline",
  stream: null,
  data: {
    entries: [
      { timestamp: "14:02:11", action: "قرأ ملف التقرير الفصلي", tier: "read", modality: "text", result: "ok" },
      { timestamp: "14:03:40", action: "نقل ملفين إلى «التقارير»", tier: "reversible", modality: "gesture", result: "ok" },
      { timestamp: "14:05:02", action: "حذف مسودّة قديمة", tier: "destructive", modality: "voice", result: "ok" },
      { timestamp: "14:06:15", action: "أعاد تشغيل خدمة الشبكة", tier: "system", modality: "text", result: "pending" },
    ],
  },
};

export const mediaFixture: Visualization & { data: MediaData } = {
  type: "media",
  stream: null,
  data: {
    poster: "/assets/poster-gold-night.png",
    filename: "غروب.heic",
    sizeLabel: "2.4MB",
    contentType: "image/heic",
  },
};

/** All 7 fixtures keyed by envelope type, for the gallery to iterate. */
export const visualizationFixtures: Record<Visualization["type"], Visualization> = {
  plan_flow: planFlowFixture,
  progress: progressFixture,
  file_tree: fileTreeFixture,
  gauges: gaugesFixture,
  comparison: comparisonFixture,
  timeline: timelineFixture,
  media: mediaFixture,
};
