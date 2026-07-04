"use client";
// Folder states (S-62): empty / permission-denied / indexing. Rendered in place of the
// main pane's active view when the folder is in one of these states.
import { useI18n } from "../../../src/i18n/index.tsx";
import { Icon } from "../ui/icons.tsx";
import { Skeleton } from "../ui/index.ts";

export function EmptyFolderState(): React.ReactElement {
  const { t } = useI18n();
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        gap: "var(--space-2)",
        padding: "var(--space-6)",
        borderRadius: "var(--radius-lg)",
        background: "var(--th-glass)",
        border: "1px solid var(--th-border)",
      }}
    >
      <span style={{ fontSize: "26px", color: "var(--th-text-4)" }} aria-hidden>✧</span>
      <p style={{ margin: 0, fontSize: "var(--text-body-sm)", fontWeight: 600, color: "var(--text-tertiary)" }}>
        {t("files.emptyFolder")}
      </p>
      <p style={{ margin: 0, fontSize: "var(--text-caption)", color: "var(--th-text-4)", lineHeight: 1.6 }}>
        {t("files.emptyBody")}
      </p>
    </div>
  );
}

export function PermissionDeniedState(): React.ReactElement {
  const { t } = useI18n();
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        gap: "var(--space-2)",
        padding: "var(--space-6)",
        borderRadius: "var(--radius-lg)",
        background: "var(--th-glass)",
        border: "1px solid var(--th-tier3-border)",
      }}
    >
      <Icon name="lock" size={22} style={{ color: "var(--th-tier3-text)" }} />
      <p style={{ margin: 0, fontSize: "var(--text-body-sm)", fontWeight: 600, color: "var(--th-tier3-text)" }}>
        {t("files.permissionDenied")}
      </p>
      <p style={{ margin: 0, fontSize: "var(--text-caption)", color: "var(--th-text-4)" }}>
        {t("files.permissionBody")}
      </p>
    </div>
  );
}

export function IndexingState(): React.ReactElement {
  const { t } = useI18n();
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-2)",
        padding: "var(--space-6)",
        borderRadius: "var(--radius-lg)",
        background: "var(--th-glass)",
        border: "1px solid var(--th-border)",
      }}
    >
      <Skeleton lines={3} />
      <span
        style={{
          marginTop: "var(--space-1)",
          fontFamily: "var(--th-mono)",
          fontSize: "9.5px",
          letterSpacing: "var(--tracking-overline)",
          color: "var(--th-text-4)",
        }}
      >
        {t("files.indexingTag")}
      </span>
    </div>
  );
}
