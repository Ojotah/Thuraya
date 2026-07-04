"use client";
// Calculator + converter — العنقاء / ANKAA · CALC (terminal-widgets.md §2.3.6). A genuinely
// live basic 4-function keypad (LTR island, per design); the currency converter row is static.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";

type Op = "÷" | "×" | "−" | "+";

export function Calc(): React.ReactElement {
  const { t } = useI18n();
  const [display, setDisplay] = useState("1738.5");
  const [pending, setPending] = useState<{ value: number; op: Op } | null>(null);
  const [fresh, setFresh] = useState(true);

  const pressDigit = (d: string) => {
    setDisplay((cur) => (fresh || cur === "0" ? d : cur + d));
    setFresh(false);
  };

  const applyOp = (op: Op) => {
    const current = parseFloat(display) || 0;
    setPending({ value: current, op });
    setFresh(true);
  };

  const equals = () => {
    if (!pending) return;
    const current = parseFloat(display) || 0;
    let result = current;
    switch (pending.op) {
      case "÷": result = pending.value / (current || 1); break;
      case "×": result = pending.value * current; break;
      case "−": result = pending.value - current; break;
      case "+": result = pending.value + current; break;
    }
    setDisplay(String(Math.round(result * 100) / 100));
    setPending(null);
    setFresh(true);
  };

  const keys: { label: string; kind: "digit" | "op" | "eq"; span?: number }[] = [
    { label: "7", kind: "digit" }, { label: "8", kind: "digit" }, { label: "9", kind: "digit" }, { label: "÷", kind: "op" },
    { label: "4", kind: "digit" }, { label: "5", kind: "digit" }, { label: "6", kind: "digit" }, { label: "×", kind: "op" },
    { label: "1", kind: "digit" }, { label: "2", kind: "digit" }, { label: "3", kind: "digit" }, { label: "−", kind: "op" },
    { label: "0", kind: "digit" }, { label: "=", kind: "eq", span: 3 },
  ];

  const formatted = Number(display).toLocaleString("en-US", { minimumFractionDigits: display.includes(".") ? 1 : 0, maximumFractionDigits: 2 });

  return (
    <WidgetShell name={t("ambient.calc.title")} tag={t("ambient.calc.tag")}>
      <div dir="ltr" style={{ padding: "var(--space-2) var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        <div
          style={{
            textAlign: "end",
            fontFamily: "var(--th-mono)",
            fontSize: "20px",
            fontWeight: 700,
            color: "var(--th-gold-hi)",
            background: "rgba(2,11,34,.5)",
            border: "1px solid var(--th-border)",
            borderRadius: "var(--radius-sm)",
            padding: "var(--space-2) var(--space-3)",
          }}
        >
          {formatted}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "4px", fontFamily: "var(--th-mono)", fontSize: "11px" }}>
          {keys.map((k, i) => (
            <button
              key={i}
              className="th-focusable"
              onClick={() => {
                if (k.kind === "digit") pressDigit(k.label);
                else if (k.kind === "op") applyOp(k.label as Op);
                else equals();
              }}
              style={{
                gridColumn: k.span ? `span ${k.span}` : undefined,
                padding: "7px 0",
                borderRadius: "var(--radius-sm)",
                border: k.kind === "eq" ? "none" : k.kind === "op" ? "1px solid var(--th-border-gold)" : "1px solid var(--th-border)",
                background:
                  k.kind === "eq" ? "var(--gradient-gold)" : k.kind === "op" ? "var(--th-gold-wash-2)" : "var(--th-fill-1)",
                color: k.kind === "eq" ? "var(--text-on-gold)" : k.kind === "op" ? "var(--gold-300, var(--th-gold-mid))" : "var(--th-mist)",
                fontWeight: k.kind === "eq" ? 700 : 400,
                cursor: "pointer",
              }}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid var(--th-border)",
            paddingTop: "var(--space-2)",
            fontSize: "11px",
          }}
        >
          <span style={{ color: "var(--th-text-4)" }}>{t("ambient.calc.convertLabel")}</span>
          <span style={{ fontFamily: "var(--th-mono)", color: "var(--th-text-3)" }}>
            100 USD = <span style={{ color: "var(--th-gold-hi)" }}>70.9 JOD</span>
          </span>
        </div>
      </div>
    </WidgetShell>
  );
}
