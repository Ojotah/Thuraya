"use client";
// السماك SPICA — the file-system browser star (S-61, viewers.md §5.1).
// Hosts search + view-mode switch + breadcrumb/ops bar + tree + active view + properties.
// Static sample data (matches the mockup's data shapes exactly, viewers.md §5.1.4).
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard, SearchPill, Segmented, type SegOption } from "../ui/index.ts";
import TreePane from "./TreePane.tsx";
import OpsBar from "./OpsBar.tsx";
import ListView, { FILE_ROWS } from "./ListView.tsx";
import GridView from "./GridView.tsx";
import ColumnsView from "./ColumnsView.tsx";
import DragGhost from "./DragGhost.tsx";
import PropertiesPane from "./PropertiesPane.tsx";
import { EmptyFolderState, IndexingState, PermissionDeniedState } from "./FolderStates.tsx";

type ViewMode = "list" | "grid" | "cols";
type FolderState = "normal" | "empty" | "denied" | "indexing";

export default function FileBrowser({
  folderState = "normal",
}: {
  /** Force one of the S-62 folder states for isolation/demo purposes. */
  folderState?: FolderState;
}): React.ReactElement {
  const { t } = useI18n();
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(FILE_ROWS.filter((r) => r.selected).map((r) => r.id))
  );
  const showDragGhost = true;

  const viewOptions: SegOption<ViewMode>[] = [
    { value: "list", label: t("files.viewList") },
    { value: "grid", label: t("files.viewGrid") },
    { value: "cols", label: t("files.viewColumns") },
  ];

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedFile = FILE_ROWS.find((r) => selectedIds.has(r.id)) ?? FILE_ROWS[1];

  return (
    <GlassCard style={{ borderRadius: "24px" }}>
      {/* Title row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "var(--space-3) var(--space-5)",
          borderBlockEnd: "1px solid var(--th-border)",
          flexWrap: "wrap",
          gap: "var(--space-3)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span style={{ color: "var(--th-gold)", fontSize: "14px", textShadow: "var(--th-glow-gold-strong)" }} aria-hidden>✦</span>
          <span style={{ fontSize: "14.5px", fontWeight: 600 }}>السماك</span>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: "var(--tracking-overline)", color: "var(--th-text-4)" }}>
            SPICA · FILES
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
          <SearchPill placeholder={t("files.search")} style={{ minInlineSize: "200px" }} />
          <Segmented options={viewOptions} value={viewMode} onChange={setViewMode} size="s" />
        </div>
      </div>

      {/* Breadcrumb + ops */}
      <OpsBar itemCount={FILE_ROWS.length} />

      {/* Body: tree | main | properties */}
      <div style={{ display: "flex", minBlockSize: "300px", position: "relative" }}>
        <TreePane />

        <div style={{ flex: 1, padding: "var(--space-4) var(--space-5)", position: "relative" }}>
          {folderState === "empty" && <EmptyFolderState />}
          {folderState === "denied" && <PermissionDeniedState />}
          {folderState === "indexing" && <IndexingState />}
          {folderState === "normal" && (
            <>
              {viewMode === "list" && (
                <ListView selectedIds={selectedIds} onSelect={toggleSelect} />
              )}
              {viewMode === "grid" && (
                <GridView selectedIds={selectedIds} onSelect={toggleSelect} />
              )}
              {viewMode === "cols" && <ColumnsView />}
              {showDragGhost && selectedIds.size > 1 && <DragGhost target="التقارير" />}
            </>
          )}
        </div>

        <PropertiesPane file={selectedFile} />
      </div>
    </GlassCard>
  );
}
