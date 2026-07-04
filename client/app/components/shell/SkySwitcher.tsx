"use client";
// Sky switcher (S-32): a segmented control of sky tabs. Switching triggers the frame's
// th-skyrot remount entrance (720ms) — the "sky turns" (living-sky.md §3e).
import { Segmented } from "../ui/index.ts";

export interface SkyTab {
  id: string;
  label: string;
}

export function SkySwitcher({ tabs, value, onChange }: { tabs: SkyTab[]; value: string; onChange: (id: string) => void }): React.ReactElement {
  return (
    <Segmented
      options={tabs.map((t) => ({ value: t.id, label: t.label }))}
      value={value}
      onChange={onChange}
    />
  );
}
