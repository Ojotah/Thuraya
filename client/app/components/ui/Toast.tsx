"use client";
// Toast system (S-21). Flex-centered fixed strip (D14 fix — NOT translateX), 4200ms lifetime,
// dir-aware th-streak entry (D13). useToast().push(variant, message).
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

export type ToastVariant = "info" | "success" | "warn" | "error";
interface ToastItem { id: number; variant: ToastVariant; message: string }

interface ToastApi { push: (variant: ToastVariant, message: string) => void }
const ToastContext = createContext<ToastApi | null>(null);

const LIFETIME = 4200;

const TONE: Record<ToastVariant, { color: string; border: string; bg: string }> = {
  info: { color: "var(--th-info-hi)", border: "var(--th-info-border)", bg: "var(--th-info-soft)" },
  success: { color: "var(--th-success-hi)", border: "var(--th-success-border)", bg: "var(--th-success-soft)" },
  warn: { color: "var(--th-gold-mid)", border: "var(--th-border-gold)", bg: "var(--th-gold-wash-2)" },
  error: { color: "var(--th-tier3-text)", border: "var(--th-tier3-border)", bg: "var(--th-tier3-soft)" },
};

export function ToastProvider({ children }: { children: ReactNode }): React.ReactElement {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const push = useCallback((variant: ToastVariant, message: string) => {
    const id = seq.current++;
    setItems((xs) => [...xs, { id, variant, message }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), LIFETIME);
  }, []);

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div
        aria-live="polite"
        style={{
          position: "fixed",
          insetBlockEnd: "var(--space-6)",
          insetInline: 0,
          display: "flex",
          flexDirection: "column-reverse",
          alignItems: "center",
          gap: "var(--space-2)",
          pointerEvents: "none",
          zIndex: 80,
        }}
      >
        {items.map((it) => {
          const tone = TONE[it.variant];
          return (
            <div
              key={it.id}
              className="th-toast"
              style={{
                pointerEvents: "auto",
                display: "flex",
                alignItems: "center",
                gap: "var(--space-2)",
                maxInlineSize: "min(90vw, 30rem)",
                padding: "var(--space-3) var(--space-4)",
                borderRadius: "var(--radius-md)",
                background: "var(--th-glass-deep)",
                backdropFilter: "blur(var(--glass-blur))",
                border: `1px solid ${tone.border}`,
                color: tone.color,
                fontSize: "var(--text-body-sm)",
                boxShadow: "var(--shadow-lg)",
              }}
            >
              <span aria-hidden style={{ inlineSize: "6px", blockSize: "6px", borderRadius: "var(--radius-full)", background: tone.color, boxShadow: `0 0 8px ${tone.color}` }} />
              {it.message}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const v = useContext(ToastContext);
  // Graceful no-op if used outside a provider (e.g. isolated gallery cells).
  return v ?? { push: () => {} };
}
