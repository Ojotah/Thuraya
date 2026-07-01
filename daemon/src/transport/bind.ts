// Private-interface binding (§10, §17.1 P4): the daemon's WS/WebRTC-signaling server must
// never expose a public port — it binds to a WireGuard/Tailscale interface, or loopback for
// local dev. This module resolves the configured interface name to a real bind address when
// present, and REFUSES an all-interfaces/public-looking bind unless explicitly overridden.
import { networkInterfaces } from "node:os";

export interface ResolvedBind {
  host: string;
  /** true iff `host` came from a real, currently-up network interface (not a fallback). */
  real: boolean;
  note: string;
}

const PUBLIC_LOOKING = new Set(["0.0.0.0", "::"]);

/**
 * Resolve `config.transport.bind` (an interface name, e.g. "tailscale0"/"wg0", or an explicit
 * "127.0.0.1"/"localhost") to an address to bind the WS server to.
 *
 * Real deployment: WireGuard/Tailscale creates the interface; this returns its real address.
 * This sandbox/dev environment has no live tunnel, so when the named interface doesn't exist
 * we fall back to loopback and say so LOUDLY (§15 — no silent skips) rather than pretending.
 */
export function resolveBindHost(ifaceName: string): ResolvedBind {
  if (ifaceName === "127.0.0.1" || ifaceName === "localhost") {
    return { host: "127.0.0.1", real: true, note: "explicit loopback bind (dev mode)" };
  }
  const nets = networkInterfaces();
  const candidates = nets[ifaceName];
  if (candidates) {
    const v4 = candidates.find((c) => c.family === "IPv4" && !c.internal);
    if (v4) {
      return { host: v4.address, real: true, note: `bound to REAL tunnel interface "${ifaceName}" (${v4.address})` };
    }
  }
  return {
    host: "127.0.0.1",
    real: false,
    note:
      `SIMULATED: interface "${ifaceName}" is not present on this host (no live WireGuard/Tailscale tunnel in ` +
      `this environment) — falling back to loopback so the transport is still exercised end-to-end. Deploy with ` +
      `${ifaceName} present (wg-quick up / tailscale up) for the real private-tunnel bind.`,
  };
}

/**
 * Hard guard: refuse to start if the config asks for a public port, or the resolved host looks
 * like an all-interfaces bind. Thuraya is reachable only over the private tunnel (§10, §16).
 */
export function assertNoPublicExposure(host: string, publicPort: number | null): void {
  if (publicPort !== null) {
    throw new Error(
      `Refusing to start: config transport.publicPort must be null (Thuraya never exposes a public port, §10). Got ${publicPort}.`,
    );
  }
  if (PUBLIC_LOOKING.has(host) && process.env.THURAYA_ALLOW_PUBLIC_BIND !== "1") {
    throw new Error(
      `Refusing to bind the WebSocket server to "${host}" — that looks like an all-interfaces/public bind. ` +
        `Set transport.bind to a private tunnel interface (tailscale0/wg0) or loopback for dev. ` +
        `(Set THURAYA_ALLOW_PUBLIC_BIND=1 only if you understand the exposure.)`,
    );
  }
}
