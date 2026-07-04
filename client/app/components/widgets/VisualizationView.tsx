"use client";
// VisualizationView (U9 default export): switches a frozen `Visualization` envelope
// {type, data, stream} to the matching widget. This is the render target for
// ToolResult.display.kind === "visualization" (via display.ref) — U7/U8/U14 host it.
// Every widget below is a PURE render of `data` — zero model markup (P6-ENVELOPE-1).
import type { Visualization } from "@thuraya/shared";
import { PlanFlow, type PlanFlowData } from "./PlanFlow.tsx";
import { Progress, type ProgressData } from "./Progress.tsx";
import { FileTree, type FileTreeData } from "./FileTree.tsx";
import { Gauges, type GaugesData, type SystemInfoLike } from "./Gauges.tsx";
import { Comparison, type ComparisonData } from "./Comparison.tsx";
import { Timeline, type TimelineData } from "./Timeline.tsx";
import { Media, type MediaData } from "./Media.tsx";
import type { WidgetState } from "./WidgetShell.tsx";

export default function VisualizationView({
  visualization,
  state = "ready",
  /** Opportunistic system_info-shaped tool content, only consumed when type === "gauges". */
  toolResult,
}: {
  visualization: Visualization;
  state?: WidgetState;
  toolResult?: SystemInfoLike;
}): React.ReactElement {
  const { type, data, stream } = visualization;

  switch (type) {
    case "plan_flow":
      return <PlanFlow data={data as PlanFlowData} stream={stream} state={state} />;
    case "progress":
      return <Progress data={data as ProgressData} stream={stream} state={state} />;
    case "file_tree":
      return <FileTree data={data as FileTreeData} stream={stream} state={state} />;
    case "gauges":
      return <Gauges data={data as GaugesData} toolResult={toolResult} stream={stream} state={state} />;
    case "comparison":
      return <Comparison data={data as ComparisonData} stream={stream} state={state} />;
    case "timeline":
      return <Timeline data={data as TimelineData} stream={stream} state={state} />;
    case "media":
      return <Media data={data as MediaData} stream={stream} state={state} />;
    default: {
      // Exhaustiveness guard — the union is frozen per @thuraya/shared; a new type
      // would be a schema-boundary change, not something this switch may special-case.
      const _exhaustive: never = type;
      return <></>;
    }
  }
}

export { VisualizationView };
