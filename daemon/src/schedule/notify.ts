// Notification backends for scheduled jobs (§3.7).
//
// Desktop: spawns `notify-send` (Linux/DBus). If it's missing (headless box, non-Linux dev
// machine, minimal container), we degrade gracefully — log a note instead of throwing, so a
// scheduler firing a job never crashes the daemon just because there's no desktop session.
//
// Phone: `pushToPhone` is a PLACEHOLDER. Real cross-device push (§3.7, §10) needs a Web Push
// subscription per device (VAPID keys, a `push_subscriptions` table keyed by device id from
// session/devices.ts, and the `web-push` protocol) — that's a deployment/infra concern for a
// later phase, not something to fake with a new dependency here (offline workspace, no new
// npm deps). For now we log the exact payload that WOULD be sent, so the plumbing above it
// (scheduler -> notify) is fully exercised and testable end to end.
import { spawn } from "node:child_process";
import { execFileSync } from "node:child_process";

export interface DesktopNotifyOptions {
  title: string;
  body?: string;
  urgency?: "low" | "normal" | "critical";
}

export interface PhonePushPayload {
  title: string;
  body?: string;
  data?: Record<string, unknown>;
}

let notifySendAvailable: boolean | null = null;

function hasNotifySend(): boolean {
  if (notifySendAvailable !== null) return notifySendAvailable;
  try {
    execFileSync("which", ["notify-send"], { stdio: ["ignore", "ignore", "ignore"], timeout: 2000 });
    notifySendAvailable = true;
  } catch {
    notifySendAvailable = false;
  }
  return notifySendAvailable;
}

/**
 * Fire a desktop notification via `notify-send` (Linux/DBus, §3.7). Never throws — on any
 * failure (binary absent, no DBus session, etc.) it logs and returns a structured result so
 * callers (the scheduler's fire loop) can keep going.
 */
export function notifyDesktop(
  opts: DesktopNotifyOptions,
  log: (m: string) => void = (m) => console.error(m),
): { ok: boolean; method: "notify-send" | "none"; note?: string } {
  if (!hasNotifySend()) {
    const note = "notify-send not found on PATH; desktop notification skipped (degraded).";
    log(`[notify] ${note} title=${JSON.stringify(opts.title)}`);
    return { ok: false, method: "none", note };
  }

  try {
    const args = ["--app-name=Thuraya", `--urgency=${opts.urgency ?? "normal"}`, opts.title];
    if (opts.body) args.push(opts.body);
    // Fire-and-forget: don't let a hung notify-daemon block the scheduler tick.
    const child = spawn("notify-send", args, { stdio: "ignore", detached: true });
    child.unref();
    return { ok: true, method: "notify-send" };
  } catch (err) {
    const note = `notify-send failed to spawn: ${err instanceof Error ? err.message : String(err)}`;
    log(`[notify] ${note}`);
    return { ok: false, method: "none", note };
  }
}

/**
 * PLACEHOLDER for real Web Push (§3.7, §10). Logs the exact payload that would be delivered
 * to every registered device's push subscription. Wiring real VAPID push is a deployment
 * concern (needs generated VAPID keys + a subscription store) — noted for a later phase.
 */
export function pushToPhone(
  payload: PhonePushPayload,
  log: (m: string) => void = (m) => console.error(m),
): { ok: true; method: "logged-placeholder"; payload: PhonePushPayload } {
  log(`[push] (placeholder — no real Web Push wired yet) would send: ${JSON.stringify(payload)}`);
  return { ok: true, method: "logged-placeholder", payload };
}
