"use client";
// file_tree widget (S-46, viewers.md §5.1.3 tree pane): expand/collapse chevrons,
// selected gold row, folder/file glyph colors. Pure render of `data`.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Icon } from "../ui/index.ts";
import { WidgetShell, type WidgetState } from "./WidgetShell.tsx";

export interface FileTreeNode {
  name: string;
  kind: "folder" | "file";
  children?: FileTreeNode[];
  selected?: boolean;
  expanded?: boolean;
  glyphColor?: string;
}

export interface FileTreeData {
  root: FileTreeNode;
}

function Node({ node, depth }: { node: FileTreeNode; depth: number }): React.ReactElement {
  const [open, setOpen] = useState(node.expanded ?? depth === 0);
  const hasChildren = node.kind === "folder" && !!node.children?.length;
  return (
    <div>
      <div
        role={hasChildren ? "button" : undefined}
        onClick={hasChildren ? () => setOpen((o) => !o) : undefined}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "7px",
          padding: "6px var(--space-2)",
          borderRadius: "var(--radius-sm)",
          marginInlineStart: depth * 14,
          fontSize: "12.5px",
          cursor: hasChildren ? "pointer" : "default",
          background: node.selected ? "var(--th-gold-wash-2)" : "transparent",
          border: node.selected ? "1px solid var(--th-border-gold)" : "1px solid transparent",
          color: node.selected ? "var(--text-primary)" : "var(--th-text-3)",
        }}
      >
        {hasChildren ? (
          <span style={{ color: "var(--th-gold)", fontSize: "9px", display: "inline-block", transform: open ? "rotate(90deg)" : undefined, transition: "transform 160ms" }}>▸</span>
        ) : (
          <span style={{ inlineSize: 9 }} />
        )}
        <Icon
          name={node.kind === "folder" ? (open ? "folder-open" : "folder") : "file-text"}
          size={13}
          style={{ color: node.glyphColor ?? (node.kind === "folder" ? "var(--th-gold)" : "var(--th-info-hi)") }}
        />
        <span>{node.name}</span>
      </div>
      {hasChildren && open && node.children!.map((c, i) => <Node key={i} node={c} depth={depth + 1} />)}
    </div>
  );
}

export function FileTree({
  data,
  stream,
  name = "السماك",
  annotation = "FILE TREE",
  state = "ready",
}: {
  data: FileTreeData;
  stream?: string | null;
  name?: string;
  annotation?: string;
  state?: WidgetState;
}): React.ReactElement {
  const { t } = useI18n();
  return (
    <WidgetShell name={name} annotation={annotation} state={!data.root ? "empty" : state}>
      {data.root ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: "12.5px" }}>
          <Node node={data.root} depth={0} />
        </div>
      ) : (
        <p style={{ fontSize: "var(--text-body-sm)", color: "var(--th-text-4)" }}>{t("widgets.empty")}</p>
      )}
      {/* P6 wires `stream` for live tree updates. */}
    </WidgetShell>
  );
}
