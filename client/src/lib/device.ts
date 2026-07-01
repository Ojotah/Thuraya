// Device-class + sensor advertisement (§10.1). Heuristic, client-side; the daemon trusts what
// it's told and just enables the matching profile — no server-side UA sniffing.
export type DeviceClass = "linux-desktop" | "other-desktop" | "mobile";

export function detectDeviceClass(): DeviceClass {
  if (typeof navigator === "undefined") return "linux-desktop"; // SSR fallback, never shipped to a real device
  const ua = navigator.userAgent || "";
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const coarsePointer = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const narrow = typeof window !== "undefined" && window.innerWidth < 768;
  if (isMobileUA || (coarsePointer && narrow)) return "mobile";

  const uaDataPlatform = (navigator as unknown as { userAgentData?: { platform?: string } }).userAgentData?.platform;
  const platform = uaDataPlatform ?? navigator.platform ?? "";
  if (/linux/i.test(platform) && !/android/i.test(ua)) return "linux-desktop";
  return "other-desktop";
}

export function detectSensors(): string[] {
  if (typeof navigator === "undefined" || typeof window === "undefined") return [];
  const sensors: string[] = [];
  if (navigator.mediaDevices) sensors.push("camera", "mic");
  if ("ontouchstart" in window) sensors.push("touch");
  if ("DeviceMotionEvent" in window) sensors.push("accelerometer");
  if ("DeviceOrientationEvent" in window) sensors.push("gyroscope");
  if (navigator.geolocation) sensors.push("geolocation");
  return sensors;
}

/** Stable per-device id, persisted so a returning device is recognized (§10). */
export function getOrCreateDeviceId(): string {
  const key = "thuraya.deviceId";
  let id = window.localStorage.getItem(key);
  if (!id) {
    id = `device-${crypto.randomUUID()}`;
    window.localStorage.setItem(key, id);
  }
  return id;
}
