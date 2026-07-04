"use client";
// Tree pane (S-46 recipe, viewers.md §5.1.3): expandable folder tree, inline-start side
// (flips to inline-end automatically under RTL/LTR flip since it's a normal flow child).
import { useState } from "react";
import { Icon } from "../ui/icons.tsx";

export interface TreeNode {
  id: string;
  label: string;
  depth: number;
  expanded?: boolean;
  collapsedRoot?: boolean;
  selected?: boolean;
}

const NODES: TreeNode[] = [
  { id: "work", label: "سماء العمل", depth: 0, expanded: true },
  { id: "thuraya", label: "الثريّا", depth: 1, selected: true },
  { id: "reports", label: "التقارير", depth: 1 },
  { id: "media", label: "الوسائط", depth: 1 },
  { id: "research", label: "سماء البحث", depth: 0, collapsedRoot: true },
  { id: "archive", label: "الأرشيف", depth: 0, collapsedRoot: true },
];

export default function TreePane({
  selectedId = "thuraya",
  onSelect,
}: {
  selectedId?: string;
  onSelect?: (id: string) => void;
}): React.ReactElement {
  const [selected, setSelected] = useState(selectedId);
  const pick = (id: string) => {
    setSelected(id);
    onSelect?.(id);
  };

  return (
    <nav
      aria-label="tree"
      style={{
        inlineSize: "190px",
        flexShrink: 0,
        borderInlineEnd: "1px solid var(--th-border)",
        padding: "var(--space-3) var(--space-2)",
        display: "flex",
        flexDirection: "column",
        gap: "2px",
        fontSize: "12.5px",
      }}
    >
      {NODES.map((n) => {
        const isRoot = n.depth === 0;
        const isSelected = n.id === selected;
        return (
          <button
            key={n.id}
            type="button"
            onClick={() => pick(n.id)}
            className="th-focusable"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-2)",
              padding: "var(--space-1) var(--space-2)",
              marginInlineStart: isRoot ? 0 : "14px",
              borderRadius: "var(--radius-sm)",
              border: isSelected ? "1px solid var(--th-border-gold)" : "1px solid transparent",
              background: isSelected ? "var(--th-gold-wash-2)" : "transparent",
              color: isSelected ? "var(--text-primary)" : n.collapsedRoot ? "var(--th-text-4)" : "var(--text-tertiary)",
              cursor: "pointer",
              textAlign: "start",
              font: "inherit",
            }}
          >
            {isRoot ? (
              <span style={{ color: "var(--th-gold)", fontSize: "9px", flexShrink: 0 }} aria-hidden>
                {n.expanded ? "▾" : "▸"}
              </span>
            ) : (
              <Icon
                name={isSelected ? "folder-open" : "folder"}
                size={13}
                style={{ color: isSelected ? "var(--th-gold)" : "var(--text-tertiary)", flexShrink: 0 }}
              />
            )}
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
