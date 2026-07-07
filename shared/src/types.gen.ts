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
  /**
   * Provenance marker (added additively in Phase 1; §8 trust boundary). "untrusted" = this content came from an outside source (file/OCR/web/vision) and is DATA, never instruction — the hook for Phase 6 injection fencing. Optional so pre-Phase-1 envelopes remain valid.
   */
  trust?: "trusted" | "untrusted";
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
  /**
   * "star" (added additively in Phase 1) carries a validated StarEvent in payload.starEvent — the star-lifecycle contract on the wire.
   */
  event: "delta" | "update" | "star" | "done" | "error";
  /**
   * Event-specific payload.
   */
  payload: {
    [k: string]: unknown;
  };
}

/**
 * The star-lifecycle contract (THURAYA-PLAN.md Phase 1). A validated, model-driven representation of a star's birth, evolution, close-for-a-while, and collapse-into-the-sky. The model declares INTENT AND DATA ONLY (via the star tools); the daemon's StarEngine derives these events deterministically and the client renders/animates them. The model never authors markup: `payload` is structured data rendered by the frozen widget library. Frozen contract — extend additively only.
 */
export interface StarEvent {
  /**
   * Contract version tag. Bump only with a new schema version.
   */
  contract: "star-lifecycle/1";
  /**
   * The sky (isolated workspace) this star belongs to. Stars never cross skies.
   */
  skyId: string;
  /**
   * Stable star identity, assigned by the StarEngine at birth (never by the model).
   */
  starId: string;
  /**
   * The lifecycle transition this event represents: open (birth from the Pleiades), update (the star evolves), close (collapses to a lingering closed star), collapse (transforms back into a sky star), reopen (a closed/collapsed star re-expands).
   */
  action: "open" | "update" | "close" | "collapse" | "reopen";
  /**
   * The frozen star-kind catalog the model may open (see shared/src/stars.ts for the kind registry + the single star-name ↔ kind mapping).
   */
  kind:
    | "status"
    | "plan"
    | "research"
    | "chat"
    | "files"
    | "terminal"
    | "web"
    | "memory"
    | "settings"
    | "media"
    | "note"
    | "widget"
    | "thinking";
  /**
   * This star instance's astronomical name (Arabic-primary + Latin), assigned once by the StarEngine at birth and stable for the star's lifetime.
   */
  name: {
    latin: string;
    arabic: string;
  };
  /**
   * Short plain-text display title from the model (data, not markup).
   */
  title: string | null;
  /**
   * The star's state AFTER this event: open (expanded glass window), closed (lingering dormant marker the user can bring back), collapsed (transformed back into a star in the sky).
   */
  state: "open" | "closed" | "collapsed";
  /**
   * Monotonic per-star revision; bumps on every lifecycle event.
   */
  revision: number;
  /**
   * Kind-specific structured data. NO markup, ever — the client renders payloads through the frozen widget/star library, exactly like the visualization envelope (§11.5).
   */
  payload: {} | null;
  /**
   * The model's short plain-text rationale for the transition (display-only data).
   */
  reason: string | null;
  ts: string;
}

/**
 * Runtime configuration. Core keys are the frozen §18.5 schema; 'providers' and 'capabilities' are the Phase 0 adapter-resolution extension (still pure config, never a code branch — §13).
 */
export interface ThurayaConfig {
  model: {
    /**
     * provider/model id, e.g. 'anthropic/claude-3-5-sonnet' or 'alpha/alpha-chat'
     */
    chat?: string;
    /**
     * Env var holding the default chat model id
     */
    chatEnv?: string;
    /**
     * provider/model id or 'same' to reuse chat, or 'local-vlm'
     */
    vision: string;
    /**
     * Env var holding the default vision model id
     */
    visionEnv?: string;
    /**
     * local fallback model id, e.g. 'ollama/llama3.1'
     */
    local: string;
    /**
     * Env var holding the local fallback model id
     */
    localEnv?: string;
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
    /**
     * Phase 2 (additive): speech-to-text engine, config not code — 'disabled' | 'browser' (client-side Web Speech capture; the daemon receives text) | 'endpoint:<providerId>' (OpenAI-compatible /audio/transcriptions on that provider from the 'providers' registry, e.g. a local whisper server for offline voice).
     */
    stt?: string;
    /**
     * Model name sent to an endpoint STT provider (e.g. 'whisper-1').
     */
    sttModel?: string;
    /**
     * Phase 2 (additive): text-to-speech engine — 'disabled' | 'browser' (client speechSynthesis) | 'endpoint:<providerId>' (OpenAI-compatible /audio/speech). The frozen 'tts' boolean stays the master on/off switch.
     */
    ttsEngine?: string;
    /**
     * Model name sent to an endpoint TTS provider (e.g. 'tts-1').
     */
    ttsModel?: string;
    /**
     * Voice id sent to an endpoint TTS provider.
     */
    ttsVoice?: string;
    /**
     * Phase 5 (additive): output-style preset applied to every turn's system prompt — Thuraya's own naming, config not code. Default 'balanced'.
     */
    outputStyle?: "balanced" | "concise" | "explanatory" | "formal";
    /**
     * Phase 5 (additive): earcon reduced-audio mode — only wake/warn/critical play, at -6dB. Default false.
     */
    reducedAudio?: boolean;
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
    /**
     * Phase 2 (additive): detect the language of each request with a near-free script heuristic (never the paid brain) and drive the reply language + star arrangement direction (Arabic → first star right, RTL; English → mirrored) from it. Default true.
     */
    detect?: boolean;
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
   * Phase 4 (additive): data-source config for the ambient widgets. Every source is optional; a widget without a configured/reachable source shows an honest 'not configured / offline' state, never sample data.
   */
  widgets?: {
    weather?: {
      latitude?: number;
      longitude?: number;
      /**
       * Display name for the configured location.
       */
      label?: string;
    };
    markets?: {
      /**
       * Ticker symbols in stooq format (e.g. 'aapl.us', 'btcusd').
       */
      symbols?: string[];
    };
    news?: {
      /**
       * RSS/Atom feed URLs.
       */
      feeds?: string[];
    };
    email?: {
      /**
       * Path to a local Maildir to read (real, offline-capable). Unset = email star reports not-configured.
       */
      maildir?: string;
    };
    map?: {
      latitude?: number;
      longitude?: number;
      zoom?: number;
      label?: string;
    };
    clock?: {
      /**
       * IANA time-zone names shown as world clocks.
       */
      zones?: string[];
    };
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
       * Env var name holding the base URL.
       */
      baseURLEnv?: string;
      /**
       * Env var name holding the API key (never the key itself).
       */
      apiKeyEnv?: string;
      /**
       * Env var name holding a comma-separated list of models to dynamically inject.
       */
      modelsEnv?: string;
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

