// AUTO-GENERATED from shared/schemas/*.json by scripts/gen-types.ts. Do not edit by hand.

/**
 * Tool result envelope (daemon -> model/session). Frozen contract per THURAYA-PLAN.md §18.3.
 */
export interface ToolResult {
  toolCallId: string;
  ok: boolean;
  /**
   * Permission tier by blast radius (§8). Phase 0 uses this only as an enum stub.
   */
  tier: "read" | "reversible" | "destructive" | "system";
  modality: "text" | "voice" | "gesture" | "vision" | "fusion";
  /**
   * Structured, model-facing payload. Type-specific; never raw binary bytes.
   */
  content: {};
  display: {
    kind: "text" | "file" | "visualization" | "none";
    ref?: string;
  };
  undo: {
    token: string;
    expiresAt: string;
  } | null;
  error: {
    code: string;
    message: string;
  } | null;
}

/**
 * Visualization envelope, target of display.kind = 'visualization'. Frozen contract per THURAYA-PLAN.md §18.3. Data is type-specific and contains NO markup (§11.5).
 */
export interface Visualization {
  type: "plan_flow" | "progress" | "file_tree" | "gauges" | "comparison" | "timeline" | "media";
  /**
   * Type-specific structured data. NO markup.
   */
  data: {};
  /**
   * Channel id for live updates, or null if static.
   */
  stream: string | null;
}

/**
 * WebSocket stream frame for live widgets, STT partials, presence state. Frozen contract per THURAYA-PLAN.md §18.3.
 */
export interface StreamEvent {
  channel: string;
  seq: number;
  event: "delta" | "update" | "done" | "error";
  /**
   * Event-specific payload.
   */
  payload: {
    [k: string]: unknown;
  };
}

/**
 * Runtime configuration. Core keys are the frozen §18.5 schema; 'providers' and 'capabilities' are the Phase 0 adapter-resolution extension (still pure config, never a code branch — §13).
 */
export interface ThurayaConfig {
  model: {
    /**
     * provider/model id, e.g. 'anthropic/claude-3-5-sonnet' or 'alpha/alpha-chat'
     */
    chat: string;
    /**
     * provider/model id or 'same' to reuse chat, or 'local-vlm'
     */
    vision: string;
    /**
     * local fallback model id, e.g. 'ollama/llama3.1'
     */
    local: string;
  };
  permissions: {
    confirmDestructive: boolean;
    requirePassphraseForSystem: boolean;
    /**
     * Env var holding the secondary passphrase for system-critical actions (§8). Never the passphrase itself. Default: THURAYA_SYSTEM_PASSPHRASE.
     */
    systemPassphraseEnv?: string;
    /**
     * Minimum confirm confidence (§4.3) that clears a destructive/system gate. A lower-confidence signal must NOT clear it. Default 0.85.
     */
    confirmConfidenceThreshold?: number;
    [k: string]: unknown;
  };
  /**
   * Cost governor (§13.7): budget + pre-flight estimate + approval gate, running alongside the permission tiers (§8).
   */
  cost?: {
    /**
     * Max spend (USD) per sky/session before actions are gated. null = no per-sky cap.
     */
    budgetPerSky?: number | null;
    /**
     * Max spend (USD) per calendar day before actions are gated. null = no daily cap.
     */
    budgetPerDay?: number | null;
    /**
     * Any single model call whose pre-flight estimate exceeds this token count needs explicit approval.
     */
    gateAboveTokens?: number;
    /**
     * Apply the P1 input-cheapening pipeline (§2.4) automatically before every call.
     */
    autoCheapen?: boolean;
    [k: string]: unknown;
  };
  sensors: {
    camera: "on-demand" | "off";
    mic: "on" | "off";
    cloudVision: boolean;
    [k: string]: unknown;
  };
  interaction: {
    wakeWord: string;
    defaultMode: "push-to-talk" | "ambient";
    tts: boolean;
    [k: string]: unknown;
  };
  fidelity: {
    mode: "auto" | "low" | "medium" | "high" | "ultra";
    overrides: {};
    [k: string]: unknown;
  };
  language: {
    primary: string;
    enabled: string[];
    numerals: "auto" | "arabic" | "western";
    [k: string]: unknown;
  };
  transport: {
    /**
     * Private tunnel interface name (e.g. tailscale0, wg0) the daemon binds its WS/WebRTC-signaling server to. Never a public-facing address (§10).
     */
    bind: string;
    /**
     * Must stay null — Thuraya never exposes a public port. Present only as an explicit frozen-schema guard.
     */
    publicPort: number | null;
    /**
     * Require a matching pairing token in every client's hello frame (§4 P4). Default true in production.
     */
    requireAuth?: boolean;
    /**
     * Env var holding the pairing token. Never the token itself. Default THURAYA_TRANSPORT_TOKEN.
     */
    authTokenEnv?: string;
    [k: string]: unknown;
  };
  /**
   * Adapter provider registry. Maps a provider id -> how to construct it. Config, not code.
   */
  providers?: {
    [k: string]: {
      kind: "anthropic" | "openai-compatible";
      /**
       * For openai-compatible providers (Ollama/OpenRouter/mock).
       */
      baseURL?: string;
      /**
       * Env var name holding the API key (never the key itself).
       */
      apiKeyEnv?: string;
      name?: string;
    };
  };
  /**
   * Per-model capability flags (§13.2). Keyed by full 'provider/model' id.
   */
  capabilities?: {
    [k: string]: {
      vision?: boolean;
      streaming?: boolean;
      toolReliability?: "high" | "medium" | "low";
      /**
       * Cost in USD per output token; 0 for free.
       */
      costPerToken?: number;
      /**
       * Typical response latency class.
       */
      latencyClass?: "low" | "medium" | "high";
      /**
       * Maximum context window in tokens.
       */
      contextSize?: number;
    };
  };
  /**
   * Universal model registry + routing config (§13.3–13.4).
   */
  models?: {
    /**
     * All models the user has registered — any provider, any endpoint. Config, never code.
     */
    registry?: {
      /**
       * Canonical 'provider/model' id.
       */
      id: string;
      endpoint?: string;
      auth?: "key" | "oauth" | "none";
      /**
       * True if this model has no per-token cost.
       */
      free?: boolean;
      costPerToken?: number;
      latencyClass?: "low" | "medium" | "high";
      contextSize?: number;
      vision?: boolean;
      streaming?: boolean;
      toolReliability?: "high" | "medium" | "low";
    }[];
    /**
     * Per-sky routing policy (§13.4). 'auto' picks among user's configured models via heuristics; 'pinned' always uses the named model. NEVER auto-escalates.
     */
    routing?: {
      mode: "auto" | "pinned";
      /**
       * Required when mode='pinned'; the model id to always use.
       */
      pinned?: string;
      /**
       * If true (always), auto routing never silently switches to a stronger/paid model.
       */
      neverAutoEscalate: boolean;
    };
  };
  [k: string]: unknown;
}

