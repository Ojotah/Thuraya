import type { ChatMessage } from "../model/types.ts";
import type { Tier } from "../tools/registry.ts";
import type { Modality } from "../orchestrator.ts";

export interface SkyMeta {
  id: string;
  createdAt: string;
  deviceId?: string;
  model?: string;
  state: "active" | "archived";
  language?: string;
  direction?: "rtl" | "ltr";
}

export type DeviceClass = "linux-desktop" | "other-desktop" | "mobile";
export type FidelityMode = "auto" | "low" | "medium" | "high" | "ultra";

export interface DeviceRecord {
  id: string;
  name?: string;
  deviceClass: DeviceClass;
  sensors: string[];
  fidelityMode?: FidelityMode;
  fidelityTier?: FidelityMode;
  lastSkyId?: string;
  lastSeen: string;
}

export type Outcome = "executed" | "blocked" | "undone";

export interface AuditEntry {
  id: string;
  sessionId: string | null;
  tool: string;
  params: unknown;
  result: unknown;
  tier: Tier;
  modality: Modality;
  outcome: Outcome;
  confidence: number | null;
  sourceTrust: "trusted" | "untrusted";
  ts: string;
}

export interface IStorageEngine {
  init(): void;
  close(): void;

  // Session / Sky
  createSky(sky: SkyMeta): void;
  getSky(id: string): SkyMeta | null;
  updateSkyLanguage(id: string, language: string, direction: "rtl" | "ltr"): void;
  updateSkyModel(id: string, modelId: string | null): void;
  getLatestActiveSky(): SkyMeta | null;
  listSkies(): SkyMeta[];
  deleteSky(id: string): void;
  archiveSky(id: string): void;

  appendMessage(id: string, skyId: string, role: string, content: string, ts: string): void;
  getContext(skyId: string, limit: number): { role: string; content: string }[];

  // Stars
  createStar(id: string, skyId: string, kind: string, nameLatin: string, nameArabic: string, title: string | null, state: string, revision: number, payloadJson: string | null, createdAt: string, updatedAt: string): void;
  getStar(id: string): Record<string, unknown> | undefined;
  listStars(skyId: string): Record<string, unknown>[];
  deleteStar(id: string, skyId: string): void;
  updateStar(id: string, state: string, revision: number, payloadJson: string | null, title: string | null, updatedAt: string): void;

  // Devices
  upsertDevice(rec: {
    id: string;
    name?: string | null;
    deviceClass: string;
    sensorsJson: string;
    fidelityMode?: string | null;
    fidelityTier?: string | null;
    lastSkyId?: string | null;
    lastSeen: string;
  }): void;
  getDevice(id: string): Record<string, unknown> | undefined;
  listDevices(): Record<string, unknown>[];

  // Audit
  recordToolCall(id: string, sessionId: string | null, tool: string, paramsJson: string, resultJson: string, tier: string, modality: string, outcome: string, confidence: number | null, sourceTrust: string, ts: string): void;
  listToolCalls(sessionId?: string, limit?: number): Record<string, unknown>[];
  countToolCalls(): number;

  // Sensors
  getSensorMuted(sensor: string): boolean;
  setSensorMuted(sensor: string, muted: boolean, updatedAt: string): void;

  // Cost
  recordCost(id: string, sessionId: string | null, day: string, tokens: number, cost: number, model: string | null, ts: string): void;
  getCostForSession(sessionId: string): number;
  getCostForDay(day: string): number;

  // Snapshots
  recordSnapshot(id: string, toolCallId: string | null, kind: string, refJson: string, createdAt: string, expiresAt: string | null): void;
  getSnapshot(id: string): Record<string, unknown> | undefined;
  markSnapshotRestored(id: string, restoredAt: string): void;
}
