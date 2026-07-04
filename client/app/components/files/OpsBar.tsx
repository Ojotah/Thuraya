"use client";
// Breadcrumb + operations bar (viewers.md §5.1.2). Delete is tier-3 (destructive) styled;
// the rest are neutral operations.
import { useI18n } from "../../../src/i18n/index.tsx";
import { Button } from "../ui/index.ts";

const CRUMBS = [
  { id: "work", label: "سماء العمل", current: false },
  { id: "projects", label: "المشاريع", current: false },
  { id: "thuraya", label: "الثريّا", current: true },
];

export default function OpsBar({
  itemCount = 8,
  onDelete,
  onOpen,
  onProperties,
}: {
  itemCount?: number;
  onDelete?: () => void;
  onOpen?: () => void;
  onProperties?: () => void;
}): React.ReactElement {
  const { t, num } = useI18n();

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "var(--space-3)",
        padding: "var(--space-2) var(--space-4)",
        borderBlockEnd: "1px solid var(--th-border)",
        background: "var(--th-scrim-1)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", fontSize: "12.5px", flexWrap: "wrap" }}>
        {CRUMBS.map((c, i) => (
          <span key={c.id} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            {i > 0 && <span style={{ color: "var(--th-text-4)" }} aria-hidden>‹</span>}
            <span style={c.current ? { color: "var(--text-gold)", fontWeight: 600 } : { color: "var(--th-text-4)" }}>
              {c.label}
            </span>
          </span>
        ))}
        <span
          style={{
            marginInlineStart: "var(--space-2)",
            fontFamily: "var(--th-mono)",
            fontSize: "10px",
            color: "var(--th-text-4)",
          }}
        >
          {t("files.itemsCount", { count: num(itemCount) })}
        </span>
      </div>

      <div style={{ display: "flex", gap: "var(--space-1)" }}>
        <Button variant="ghost" size="s" onClick={onOpen}>{t("files.new")}</Button>
        <Button variant="ghost" size="s">{t("files.rename")}</Button>
        <Button variant="ghost" size="s">{t("files.copy")}</Button>
        <Button variant="ghost" size="s">{t("files.compress")}</Button>
        <Button variant="danger" size="s" onClick={onDelete}>{t("files.deleteTier")}</Button>
        {onProperties && (
          <Button variant="ghost" size="s" onClick={onProperties}>{t("files.properties")}</Button>
        )}
      </div>
    </div>
  );
}
